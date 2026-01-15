using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Invo.Data;
using Invo.DTo;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Http;

namespace Invo.Services
{
    public class InvoiceService
    {
        private readonly InvoDbContext _db;
        private readonly IHttpContextAccessor _httpContextAccessor;

        public InvoiceService(InvoDbContext db, IHttpContextAccessor httpContextAccessor)
        {
            _db = db;
            _httpContextAccessor = httpContextAccessor;
        }

        private string GetCurrentUserName()
        {
            return _httpContextAccessor.HttpContext?.User?.Identity?.Name
                   ?? "system";
        }

        /// <summary>
        /// Get all invoices (excluding soft-deleted). Optionally filter by customerId.
        /// </summary>
        public async Task<List<InvoiceDto>> GetAllAsync(Guid? customerId = null)
        {
            var query = _db.Invoices
                .Include(i => i.Lines)
                .Where(i => !i.IsDeleted)
                .AsNoTracking()
                .AsQueryable();

            if (customerId.HasValue)
            {
                query = query.Where(i => i.CustomerId == customerId.Value);
            }

            var invoices = await query.ToListAsync();
            return invoices.Select(MapToDto).ToList();
        }

        /// <summary>
        /// Get a single invoice by Id (excluding soft-deleted).
        /// </summary>
        public async Task<InvoiceDto?> GetByIdAsync(Guid id)
        {
            var invoice = await _db.Invoices
                .Include(i => i.Lines)
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.Id == id && !i.IsDeleted);

            return invoice == null ? null : MapToDto(invoice);
        }

        /// <summary>
        /// Create a new invoice with lines.
        /// </summary>
        public async Task<InvoiceDto> CreateAsync(CreateInvoiceDto input)
        {
           
            var customerExists = await _db.Customers.AnyAsync(c => c.Id == input.CustomerId);
            if (!customerExists)
            {
                throw new InvalidOperationException("Customer does not exist.");
            }

            var invoice = new Invoice
            {
                Id = Guid.NewGuid(),
                CustomerId = input.CustomerId,
                InvoiceDate = input.InvoiceDate,
                Number = await GenerateInvoiceNumberAsync(input.InvoiceDate),
                Status = InvoiceStatus.Draft,
                Lines = new List<InvoiceLine>()
            };

            foreach (var lineDto in input.Lines)
            {
                var line = new InvoiceLine
                {
                    Id = Guid.NewGuid(),
                    InvoiceId = invoice.Id,
                    Description = lineDto.Description,
                    Qty = lineDto.Qty,
                    UnitPrice = lineDto.UnitPrice,
                    TaxRate = lineDto.TaxRate
                };

                line.LineTotal = line.Qty * line.UnitPrice;
                line.TaxAmount = line.LineTotal * line.TaxRate;

                invoice.Lines.Add(line);
            }

            RecalculateTotals(invoice);

            _db.Invoices.Add(invoice);
            await _db.SaveChangesAsync();

           
            var created = await _db.Invoices
                .Include(i => i.Lines)
                .AsNoTracking()
                .FirstAsync(i => i.Id == invoice.Id);

            return MapToDto(created);
        }

        /// <summary>
        /// Update an invoice header + lines (replace all lines).
        /// Only allowed when Status == Draft.
        /// Uses raw SQL for header + delete to avoid concurrency issues.
        /// Returns null if invoice not found or soft-deleted.
        /// </summary>
        public async Task<InvoiceDto?> UpdateAsync(Guid id, CreateInvoiceDto input)
        {
            Console.WriteLine($"[InvoiceService] HARD UpdateAsync called for Id={id}");

           
            var existing = await _db.Invoices
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.Id == id && !i.IsDeleted);

            if (existing == null)
            {
                Console.WriteLine($"[InvoiceService] Invoice {id} not found or deleted.");
                return null;
            }

           
            if (existing.Status != InvoiceStatus.Draft)
            {
                throw new InvalidOperationException("Only invoices in Draft status may be updated.");
            }

          
            var customerExists = await _db.Customers
                .AsNoTracking()
                .AnyAsync(c => c.Id == input.CustomerId);

            if (!customerExists)
            {
                throw new InvalidOperationException("Customer does not exist.");
            }

          
            var newLines = input.Lines.Select(l =>
            {
                var line = new InvoiceLine
                {
                    Id = Guid.NewGuid(),
                    InvoiceId = id,
                    Description = l.Description,
                    Qty = l.Qty,
                    UnitPrice = l.UnitPrice,
                    TaxRate = l.TaxRate
                };

                line.LineTotal = line.Qty * line.UnitPrice;
                line.TaxAmount = line.LineTotal * line.TaxRate;

                return line;
            }).ToList();

           
            var tempInvoice = new Invoice { Lines = newLines };
            RecalculateTotals(tempInvoice);
            var subtotal = tempInvoice.Subtotal;
            var taxTotal = tempInvoice.TaxTotal;
            var grandTotal = tempInvoice.GrandTotal;

          
            using var tx = await _db.Database.BeginTransactionAsync();

          
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM \"InvoiceLines\" WHERE \"InvoiceId\" = {id}");

          
            await _db.Database.ExecuteSqlInterpolatedAsync(
                $@"
                UPDATE ""Invoices""
                SET ""CustomerId"" = {input.CustomerId},
                    ""InvoiceDate"" = {input.InvoiceDate},
                    ""Subtotal""   = {subtotal},
                    ""TaxTotal""   = {taxTotal},
                    ""GrandTotal"" = {grandTotal}
                WHERE ""Id"" = {id}");

           
            _db.InvoiceLines.AddRange(newLines);
            await _db.SaveChangesAsync();

            await tx.CommitAsync();

           
            var updated = await _db.Invoices
                .Include(i => i.Lines)
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.Id == id);

            if (updated == null)
            {
                Console.WriteLine($"[InvoiceService] Updated invoice could not be reloaded for Id={id}");
                return null;
            }

            Console.WriteLine($"[InvoiceService] HARD UpdateAsync completed for Id={id}");
            return MapToDto(updated);
        }

        /// <summary>
        /// Soft delete: mark invoice as deleted instead of removing.
        /// </summary>
        public async Task<bool> DeleteAsync(Guid id)
        {
            var invoice = await _db.Invoices
                .Include(i => i.Lines)
                .FirstOrDefaultAsync(i => i.Id == id);

            if (invoice == null) return false;

            invoice.IsDeleted = true;
            invoice.DeletedAt = DateTime.UtcNow;

            await _db.SaveChangesAsync();
            return true;
        }

        /// <summary>
        /// Validate status transition.
        /// </summary>
        private static bool IsValidStatusTransition(InvoiceStatus current, InvoiceStatus next)
        {
            if (current == next)
                return false;

            return current switch
            {
                InvoiceStatus.Draft => next is InvoiceStatus.Sent or InvoiceStatus.Cancelled,
                InvoiceStatus.Sent => next is InvoiceStatus.Paid or InvoiceStatus.Cancelled,
                InvoiceStatus.Paid => false,   
                InvoiceStatus.Cancelled => false, 
                _ => false
            };
        }

        /// <summary>
        /// Change invoice status (Draft/Sent/Paid/Cancelled).
        /// Guard against going "backwards" and write audit row.
        /// </summary>
        public async Task<bool> SetStatusAsync(Guid id, string status)
        {
            if (!Enum.TryParse<InvoiceStatus>(status, true, out var parsedStatus))
            {
                throw new ArgumentException("Invalid invoice status.", nameof(status));
            }

            var invoice = await _db.Invoices
                .FirstOrDefaultAsync(i => i.Id == id && !i.IsDeleted);

            if (invoice == null) return false;

            var oldStatus = invoice.Status;
            var newStatus = parsedStatus;

            if (!IsValidStatusTransition(oldStatus, newStatus))
            {
                throw new InvalidOperationException(
                    $"Invalid status transition {oldStatus} → {newStatus}.");
            }

           
            var userName = GetCurrentUserName();

           
            var history = new InvoiceStatusHistory
            {
                Id = Guid.NewGuid(),
                InvoiceId = invoice.Id,
                OldStatus = oldStatus,
                NewStatus = newStatus,
                ChangedAt = DateTime.UtcNow,
                ChangedBy = userName
            };

            invoice.Status = newStatus;
            _db.InvoiceStatusHistories.Add(history);

            await _db.SaveChangesAsync();
            return true;
        }

        /// <summary>
        /// Generate invoice number in format: INV-YYYY-MM-00001, sequential per month.
        /// </summary>
        private async Task<string> GenerateInvoiceNumberAsync(DateTime invoiceDate)
        {
            var prefix = $"INV-{invoiceDate:yyyy-MM}-";

            var lastNumber = await _db.Invoices
                .Where(i => i.Number.StartsWith(prefix))
                .OrderByDescending(i => i.Number)
                .Select(i => i.Number)
                .FirstOrDefaultAsync();

            int nextSeq = 1;

            if (!string.IsNullOrEmpty(lastNumber))
            {
                var suffix = lastNumber.Substring(prefix.Length);
                if (int.TryParse(suffix, out var currentSeq))
                {
                    nextSeq = currentSeq + 1;
                }
            }

            return $"{prefix}{nextSeq:D5}";
        }

        /// <summary>
        /// Recalculate Subtotal, TaxTotal, GrandTotal from lines.
        /// </summary>
        private static void RecalculateTotals(Invoice invoice)
        {
            invoice.Subtotal = invoice.Lines.Sum(l => l.LineTotal);
            invoice.TaxTotal = invoice.Lines.Sum(l => l.TaxAmount);
            invoice.GrandTotal = invoice.Subtotal + invoice.TaxTotal;
        }

        /// <summary>
        /// Map Invoice entity to InvoiceDto, including tax breakdown per tax rate.
        /// </summary>
        private static InvoiceDto MapToDto(Invoice invoice)
        {
            var dto = new InvoiceDto
            {
                Id = invoice.Id,
                Number = invoice.Number,
                CustomerId = invoice.CustomerId,
                InvoiceDate = invoice.InvoiceDate,
                Subtotal = invoice.Subtotal,
                TaxTotal = invoice.TaxTotal,
                GrandTotal = invoice.GrandTotal,
                Status = invoice.Status.ToString(),
                Lines = invoice.Lines.Select(l => new InvoiceLineDto
                {
                    Id = l.Id,
                    Description = l.Description,
                    Qty = l.Qty,
                    UnitPrice = l.UnitPrice,
                    TaxRate = l.TaxRate,
                    LineTotal = l.LineTotal,
                    TaxAmount = l.TaxAmount
                }).ToList()
            };

          
            var groups = invoice.Lines
                .GroupBy(l => l.TaxRate)
                .OrderBy(g => g.Key);

            var breakdown = new List<InvoiceTaxBreakdownDto>();

            foreach (var g in groups)
            {
                var taxable = g.Sum(l => l.LineTotal);
                var tax = g.Sum(l => l.TaxAmount);

                breakdown.Add(new InvoiceTaxBreakdownDto
                {
                    TaxRate = g.Key,
                    TaxableAmount = taxable,
                    TaxAmount = tax,
                    TotalWithTax = taxable + tax
                });
            }

            dto.TaxBreakdown = breakdown;

            return dto;
        }
    }
}
