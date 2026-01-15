# setup-invo-structure.ps1
# Run from inside the Invo project folder (where Invo.csproj is).

$projRoot = Get-Location

Write-Host "Project root: $projRoot" -ForegroundColor Cyan

# -----------------------------
# Ensure folders exist
# -----------------------------
$folders = @("Controllers", "Data", "DTo", "Services")

foreach ($f in $folders) {
    $path = Join-Path $projRoot $f
    if (-not (Test-Path $path)) {
        New-Item -ItemType Directory -Path $path -Force | Out-Null
        Write-Host "Created folder: $f" -ForegroundColor Green
    } else {
        Write-Host "Folder already exists: $f" -ForegroundColor Yellow
    }
}

$dtoPath        = Join-Path $projRoot "DTo"
$dataPath       = Join-Path $projRoot "Data"
$servicesPath   = Join-Path $projRoot "Services"
$controllersPath= Join-Path $projRoot "Controllers"

# -----------------------------
# DTO FILES
# -----------------------------

Write-Host "`nCreating DTO files..." -ForegroundColor Cyan

$customerDto = @'
using System;

namespace Invo.DTo
{
    public class CustomerDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? BillingAddress { get; set; }
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "CustomerDto.cs") -Value $customerDto -Encoding UTF8

$createCustomerDto = @'
namespace Invo.DTo
{
    public class CreateCustomerDto
    {
        public string Name { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? BillingAddress { get; set; }
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "CreateCustomerDto.cs") -Value $createCustomerDto -Encoding UTF8

$invoiceLineDto = @'
using System;

namespace Invo.DTo
{
    public class InvoiceLineDto
    {
        public Guid Id { get; set; }
        public string Description { get; set; } = string.Empty;
        public decimal Qty { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TaxRate { get; set; }

        public decimal LineTotal { get; set; }
        public decimal TaxAmount { get; set; }
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "InvoiceLineDto.cs") -Value $invoiceLineDto -Encoding UTF8

$createInvoiceLineDto = @'
namespace Invo.DTo
{
    public class CreateInvoiceLineDto
    {
        public string Description { get; set; } = string.Empty;
        public decimal Qty { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TaxRate { get; set; }
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "CreateInvoiceLineDto.cs") -Value $createInvoiceLineDto -Encoding UTF8

$invoiceDto = @'
using System;
using System.Collections.Generic;

namespace Invo.DTo
{
    public class InvoiceDto
    {
        public Guid Id { get; set; }
        public string Number { get; set; } = string.Empty;
        public Guid CustomerId { get; set; }
        public DateTime InvoiceDate { get; set; }

        public decimal Subtotal { get; set; }
        public decimal TaxTotal { get; set; }
        public decimal GrandTotal { get; set; }

        public string Status { get; set; } = "Draft";

        public List<InvoiceLineDto> Lines { get; set; } = new();
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "InvoiceDto.cs") -Value $invoiceDto -Encoding UTF8

$createInvoiceDto = @'
using System;
using System.Collections.Generic;

namespace Invo.DTo
{
    public class CreateInvoiceDto
    {
        public Guid CustomerId { get; set; }
        public DateTime InvoiceDate { get; set; } = DateTime.UtcNow;
        public List<CreateInvoiceLineDto> Lines { get; set; } = new();
    }
}
'@
Set-Content -Path (Join-Path $dtoPath "CreateInvoiceDto.cs") -Value $createInvoiceDto -Encoding UTF8

# -----------------------------
# DATA FILES
# -----------------------------

Write-Host "`nCreating Data files..." -ForegroundColor Cyan

$entitiesCs = @'
using System;
using System.Collections.Generic;

namespace Invo.Data
{
    public enum InvoiceStatus
    {
        Draft = 0,
        Sent = 1,
        Paid = 2,
        Cancelled = 3
    }

    public class Customer
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? BillingAddress { get; set; }

        public List<Invoice> Invoices { get; set; } = new();
    }

    public class Invoice
    {
        public Guid Id { get; set; }
        public string Number { get; set; } = string.Empty;
        public Guid CustomerId { get; set; }
        public Customer? Customer { get; set; }

        public DateTime InvoiceDate { get; set; }

        public decimal Subtotal { get; set; }
        public decimal TaxTotal { get; set; }
        public decimal GrandTotal { get; set; }

        public InvoiceStatus Status { get; set; } = InvoiceStatus.Draft;

        public List<InvoiceLine> Lines { get; set; } = new();
    }

    public class InvoiceLine
    {
        public Guid Id { get; set; }

        public Guid InvoiceId { get; set; }
        public Invoice? Invoice { get; set; }

        public string Description { get; set; } = string.Empty;
        public decimal Qty { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TaxRate { get; set; }

        public decimal LineTotal { get; set; }
        public decimal TaxAmount { get; set; }
    }
}
'@
Set-Content -Path (Join-Path $dataPath "Entities.cs") -Value $entitiesCs -Encoding UTF8

$dbContextCs = @'
using Microsoft.EntityFrameworkCore;

namespace Invo.Data
{
    public class InvoDbContext : DbContext
    {
        public InvoDbContext(DbContextOptions<InvoDbContext> options)
            : base(options)
        {
        }

        public DbSet<Customer> Customers => Set<Customer>();
        public DbSet<Invoice> Invoices => Set<Invoice>();
        public DbSet<InvoiceLine> InvoiceLines => Set<InvoiceLine>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Customer>(b =>
            {
                b.ToTable("Customers");
                b.HasKey(c => c.Id);
                b.Property(c => c.Name).IsRequired().HasMaxLength(128);
                b.Property(c => c.Email).HasMaxLength(256);
                b.Property(c => c.Phone).HasMaxLength(64);
                b.Property(c => c.BillingAddress).HasMaxLength(512);
            });

            modelBuilder.Entity<Invoice>(b =>
            {
                b.ToTable("Invoices");
                b.HasKey(i => i.Id);
                b.Property(i => i.Number).IsRequired().HasMaxLength(32);
                b.Property(i => i.Status).HasConversion<string>().HasMaxLength(32);

                b.HasOne(i => i.Customer)
                    .WithMany(c => c.Invoices)
                    .HasForeignKey(i => i.CustomerId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            modelBuilder.Entity<InvoiceLine>(b =>
            {
                b.ToTable("InvoiceLines");
                b.HasKey(l => l.Id);
                b.Property(l => l.Description).IsRequired().HasMaxLength(256);

                b.HasOne(l => l.Invoice)
                    .WithMany(i => i.Lines)
                    .HasForeignKey(l => l.InvoiceId)
                    .OnDelete(DeleteBehavior.Cascade);
            });
        }
    }
}
'@
Set-Content -Path (Join-Path $dataPath "InvoDbContext.cs") -Value $dbContextCs -Encoding UTF8

# -----------------------------
# SERVICE FILES
# -----------------------------

Write-Host "`nCreating Service files..." -ForegroundColor Cyan

$customerServiceCs = @'
using Invo.Data;
using Invo.DTo;
using Microsoft.EntityFrameworkCore;

namespace Invo.Services
{
    public class CustomerService
    {
        private readonly InvoDbContext _db;

        public CustomerService(InvoDbContext db)
        {
            _db = db;
        }

        public async Task<List<CustomerDto>> GetAllAsync()
        {
            return await _db.Customers
                .AsNoTracking()
                .Select(c => new CustomerDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Email = c.Email,
                    Phone = c.Phone,
                    BillingAddress = c.BillingAddress
                })
                .ToListAsync();
        }

        public async Task<CustomerDto?> GetByIdAsync(Guid id)
        {
            return await _db.Customers
                .AsNoTracking()
                .Where(c => c.Id == id)
                .Select(c => new CustomerDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Email = c.Email,
                    Phone = c.Phone,
                    BillingAddress = c.BillingAddress
                })
                .FirstOrDefaultAsync();
        }

        public async Task<CustomerDto> CreateAsync(CreateCustomerDto input)
        {
            var entity = new Customer
            {
                Id = Guid.NewGuid(),
                Name = input.Name,
                Email = input.Email,
                Phone = input.Phone,
                BillingAddress = input.BillingAddress
            };

            _db.Customers.Add(entity);
            await _db.SaveChangesAsync();

            return new CustomerDto
            {
                Id = entity.Id,
                Name = entity.Name,
                Email = entity.Email,
                Phone = entity.Phone,
                BillingAddress = entity.BillingAddress
            };
        }

        public async Task<CustomerDto?> UpdateAsync(Guid id, CreateCustomerDto input)
        {
            var entity = await _db.Customers.FindAsync(id);
            if (entity == null) return null;

            entity.Name = input.Name;
            entity.Email = input.Email;
            entity.Phone = input.Phone;
            entity.BillingAddress = input.BillingAddress;

            await _db.SaveChangesAsync();

            return new CustomerDto
            {
                Id = entity.Id,
                Name = entity.Name,
                Email = entity.Email,
                Phone = entity.Phone,
                BillingAddress = entity.BillingAddress
            };
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            var entity = await _db.Customers.FindAsync(id);
            if (entity == null) return false;

            _db.Customers.Remove(entity);
            await _db.SaveChangesAsync();
            return true;
        }
    }
}
'@
Set-Content -Path (Join-Path $servicesPath "CustomerService.cs") -Value $customerServiceCs -Encoding UTF8

$invoiceServiceCs = @'
using Invo.Data;
using Invo.DTo;
using Microsoft.EntityFrameworkCore;

namespace Invo.Services
{
    public class InvoiceService
    {
        private readonly InvoDbContext _db;

        public InvoiceService(InvoDbContext db)
        {
            _db = db;
        }

        public async Task<List<InvoiceDto>> GetAllAsync()
        {
            var invoices = await _db.Invoices
                .AsNoTracking()
                .Include(i => i.Lines)
                .ToListAsync();

            return invoices.Select(MapToDto).ToList();
        }

        public async Task<InvoiceDto?> GetByIdAsync(Guid id)
        {
            var invoice = await _db.Invoices
                .Include(i => i.Lines)
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.Id == id);

            return invoice == null ? null : MapToDto(invoice);
        }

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
                Number = GenerateInvoiceNumber(),
                Status = InvoiceStatus.Draft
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

            invoice = await _db.Invoices
                .Include(i => i.Lines)
                .FirstAsync(i => i.Id == invoice.Id);

            return MapToDto(invoice);
        }

        public async Task<InvoiceDto?> UpdateAsync(Guid id, CreateInvoiceDto input)
        {
            var invoice = await _db.Invoices
                .Include(i => i.Lines)
                .FirstOrDefaultAsync(i => i.Id == id);

            if (invoice == null) return null;

            var customerExists = await _db.Customers.AnyAsync(c => c.Id == input.CustomerId);
            if (!customerExists)
            {
                throw new InvalidOperationException("Customer does not exist.");
            }

            invoice.CustomerId = input.CustomerId;
            invoice.InvoiceDate = input.InvoiceDate;

            _db.InvoiceLines.RemoveRange(invoice.Lines);
            invoice.Lines.Clear();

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

            await _db.SaveChangesAsync();

            invoice = await _db.Invoices
                .Include(i => i.Lines)
                .FirstAsync(i => i.Id == id);

            return MapToDto(invoice);
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            var invoice = await _db.Invoices
                .Include(i => i.Lines)
                .FirstOrDefaultAsync(i => i.Id == id);

            if (invoice == null) return false;

            _db.Invoices.Remove(invoice);
            await _db.SaveChangesAsync();
            return true;
        }

        public async Task<bool> SetStatusAsync(Guid id, string status)
        {
            if (!Enum.TryParse<InvoiceStatus>(status, true, out var parsedStatus))
            {
                throw new ArgumentException("Invalid invoice status.", nameof(status));
            }

            var invoice = await _db.Invoices.FindAsync(id);
            if (invoice == null) return false;

            invoice.Status = parsedStatus;
            await _db.SaveChangesAsync();
            return true;
        }

        private static void RecalculateTotals(Invoice invoice)
        {
            invoice.Subtotal = invoice.Lines.Sum(l => l.LineTotal);
            invoice.TaxTotal = invoice.Lines.Sum(l => l.TaxAmount);
            invoice.GrandTotal = invoice.Subtotal + invoice.TaxTotal;
        }

        private static string GenerateInvoiceNumber()
        {
            return $"INV-{DateTime.UtcNow:yyyyMMddHHmmssfff}";
        }

        private static InvoiceDto MapToDto(Invoice invoice)
        {
            return new InvoiceDto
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
        }
    }
}
'@
Set-Content -Path (Join-Path $servicesPath "InvoiceService.cs") -Value $invoiceServiceCs -Encoding UTF8

# -----------------------------
# CONTROLLERS
# -----------------------------

Write-Host "`nCreating Controller files..." -ForegroundColor Cyan

$customersControllerCs = @'
using Invo.DTo;
using Invo.Services;
using Microsoft.AspNetCore.Mvc;

namespace Invo.Controllers
{
    [ApiController]
    [Route("api/customers")]
    public class CustomersController : ControllerBase
    {
        private readonly CustomerService _service;

        public CustomersController(CustomerService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<ActionResult<List<CustomerDto>>> GetAllAsync()
        {
            var result = await _service.GetAllAsync();
            return Ok(result);
        }

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<CustomerDto>> GetByIdAsync(Guid id)
        {
            var customer = await _service.GetByIdAsync(id);
            if (customer == null) return NotFound();
            return Ok(customer);
        }

        [HttpPost]
        public async Task<ActionResult<CustomerDto>> CreateAsync([FromBody] CreateCustomerDto input)
        {
            var created = await _service.CreateAsync(input);
            return CreatedAtAction(nameof(GetByIdAsync), new { id = created.Id }, created);
        }

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<CustomerDto>> UpdateAsync(Guid id, [FromBody] CreateCustomerDto input)
        {
            var updated = await _service.UpdateAsync(id, input);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> DeleteAsync(Guid id)
        {
            var success = await _service.DeleteAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }
    }
}
'@
Set-Content -Path (Join-Path $controllersPath "CustomersController.cs") -Value $customersControllerCs -Encoding UTF8

$invoicesControllerCs = @'
using Invo.DTo;
using Invo.Services;
using Microsoft.AspNetCore.Mvc;

namespace Invo.Controllers
{
    [ApiController]
    [Route("api/invoices")]
    public class InvoicesController : ControllerBase
    {
        private readonly InvoiceService _service;

        public InvoicesController(InvoiceService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<ActionResult<List<InvoiceDto>>> GetAllAsync()
        {
            var result = await _service.GetAllAsync();
            return Ok(result);
        }

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<InvoiceDto>> GetByIdAsync(Guid id)
        {
            var invoice = await _service.GetByIdAsync(id);
            if (invoice == null) return NotFound();
            return Ok(invoice);
        }

        [HttpPost]
        public async Task<ActionResult<InvoiceDto>> CreateAsync([FromBody] CreateInvoiceDto input)
        {
            var created = await _service.CreateAsync(input);
            return CreatedAtAction(nameof(GetByIdAsync), new { id = created.Id }, created);
        }

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<InvoiceDto>> UpdateAsync(Guid id, [FromBody] CreateInvoiceDto input)
        {
            var updated = await _service.UpdateAsync(id, input);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> DeleteAsync(Guid id)
        {
            var success = await _service.DeleteAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }

        [HttpPost("{id:guid}/status")]
        public async Task<IActionResult> SetStatusAsync(Guid id, [FromBody] string status)
        {
            var success = await _service.SetStatusAsync(id, status);
            if (!success) return NotFound();
            return NoContent();
        }
    }
}
'@
Set-Content -Path (Join-Path $controllersPath "InvoicesController.cs") -Value $invoicesControllerCs -Encoding UTF8

# -----------------------------
# Program.cs & appsettings.json
# (only create if missing)
# -----------------------------

Write-Host "`nChecking Program.cs and appsettings.json..." -ForegroundColor Cyan

$programPath = Join-Path $projRoot "Program.cs"
$appSettingsPath = Join-Path $projRoot "appsettings.json"

if (-not (Test-Path $programPath)) {
    $programCs = @'
using Invo.Data;
using Invo.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();

// Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// DbContext
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
                      ?? throw new InvalidOperationException("DefaultConnection not found.");

builder.Services.AddDbContext<InvoDbContext>(options =>
    options.UseSqlServer(connectionString));

// Our application services
builder.Services.AddScoped<CustomerService>();
builder.Services.AddScoped<InvoiceService>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
app.Run();
'@
    Set-Content -Path $programPath -Value $programCs -Encoding UTF8
    Write-Host "Created Program.cs" -ForegroundColor Green
}
else {
    Write-Host "Program.cs already exists - not overwriting." -ForegroundColor Yellow
}

if (-not (Test-Path $appSettingsPath)) {
    $appSettingsJson = @'
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\\\MSSQLLocalDB;Database=InvoDb;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
  },
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning"
    }
  },
  "AllowedHosts": "*"
}
'@
    Set-Content -Path $appSettingsPath -Value $appSettingsJson -Encoding UTF8
    Write-Host "Created appsettings.json" -ForegroundColor Green
}
else {
    Write-Host "appsettings.json already exists - not overwriting." -ForegroundColor Yellow
}

Write-Host "`n✅ Done. Now:" -ForegroundColor Green
Write-Host "  1. Make sure your Invo.csproj has EF Core + Swagger packages (I can give snippet)." -ForegroundColor Yellow
Write-Host "  2. Run: dotnet restore" -ForegroundColor Yellow
Write-Host "  3. Run: dotnet ef migrations add InitialCreate" -ForegroundColor Yellow
Write-Host "  4. Run: dotnet ef database update" -ForegroundColor Yellow
Write-Host "  5. Run the app and browse to /swagger" -ForegroundColor Yellow
