using Invo.Data;
using Invo.DTo;
using Microsoft.EntityFrameworkCore;
using Npgsql;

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

        public async Task<CustomerDto> CreateAsync(CreateCustomerDto dto)
        {
            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                var exists = await _db.Customers.AnyAsync(c =>
                    EF.Functions.ILike(c.Email, dto.Email));

                if (exists)
                    throw new InvalidOperationException("A customer with this email already exists.");
            }

            var entity = new Customer
            {
                Id = Guid.NewGuid(),
                Name = dto.Name,
                Email = dto.Email,
                Phone = dto.Phone,
                BillingAddress = dto.BillingAddress
            };

            _db.Customers.Add(entity);

            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException pg && pg.SqlState == "23505")
            {
                throw new InvalidOperationException("A customer with this email already exists.", ex);
            }

            return new CustomerDto
            {
                Id = entity.Id,
                Name = entity.Name,
                Email = entity.Email,
                Phone = entity.Phone,
                BillingAddress = entity.BillingAddress
            };
        }

        public async Task<CustomerDto?> UpdateAsync(Guid id, CreateCustomerDto dto)
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Id == id);
            if (customer == null) return null;

            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                var exists = await _db.Customers
                    .AnyAsync(c => c.Email == dto.Email && c.Id != id);

                if (exists)
                    throw new InvalidOperationException("A customer with this email already exists.");
            }

            customer.Name = dto.Name;
            customer.Email = dto.Email;
            customer.Phone = dto.Phone;
            customer.BillingAddress = dto.BillingAddress;

         
            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException pg && pg.SqlState == "23505")
            {
                throw new InvalidOperationException("A customer with this email already exists.", ex);
            }

            return new CustomerDto
            {
                Id = customer.Id,
                Name = customer.Name,
                Email = customer.Email,
                Phone = customer.Phone,
                BillingAddress = customer.BillingAddress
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
