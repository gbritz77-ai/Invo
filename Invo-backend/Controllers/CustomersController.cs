using Invo.Data;
using Invo.DTo;
using Invo.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Invo.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class CustomersController : ControllerBase
    {
        private readonly InvoDbContext _db;
        private readonly CustomerService _customerService;

        public CustomersController(InvoDbContext db, CustomerService customerService)
        {
            _db = db;
            _customerService = customerService;
        }

        // GET: api/customers
        [HttpGet]
        public async Task<ActionResult<IEnumerable<Customer>>> GetCustomers()
        {
            var customers = await _db.Customers.AsNoTracking().ToListAsync();
            return Ok(customers);
        }

        // GET: api/customers/{id}
        [HttpGet("{id:guid}")]
        public async Task<ActionResult<CustomerDto>> GetCustomer(Guid id)
        {
            var customer = await _customerService.GetByIdAsync(id);
            if (customer == null)
                return NotFound();

            return Ok(customer);
        }

        // POST: api/customers
        [HttpPost]
        public async Task<IActionResult> CreateCustomer([FromBody] CreateCustomerDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var created = await _customerService.CreateAsync(dto);
                return CreatedAtAction(nameof(GetCustomer), new { id = created.Id }, created);
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    field = "email",
                    message = ex.Message
                });
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException pg && pg.SqlState == "23505")
            {
                return Conflict(new
                {
                    field = "email",
                    message = "A customer with this email already exists."
                });
            }
        }

        // PUT: api/customers/{id}
        [HttpPut("{id:guid}")]
        public async Task<IActionResult> UpdateCustomer(Guid id, [FromBody] CreateCustomerDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var updated = await _customerService.UpdateAsync(id, dto);
                if (updated == null)
                    return NotFound();

                return Ok(updated);
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new
                {
                    field = "email",
                    message = ex.Message
                });
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException pg && pg.SqlState == "23505")
            {
                return Conflict(new
                {
                    field = "email",
                    message = "A customer with this email already exists."
                });
            }
        }

        // DELETE: api/customers/{id}
        // ONLY Admins are allowed here
        [HttpDelete("{id:guid}")]
        [Authorize(Roles = nameof(UserRole.Admin))]
        public async Task<IActionResult> DeleteCustomer(Guid id)
        {
            var existing = await _db.Customers.FindAsync(id);
            if (existing == null)
                return NotFound();

            _db.Customers.Remove(existing);
            await _db.SaveChangesAsync();

            return NoContent();
        }
    }
}
