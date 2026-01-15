using Invo.Data;
using Invo.DTo;
using Invo.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Invo.Controllers
{
    [ApiController]
    [Route("api/invoices")]
    [Authorize]
    public class InvoicesController : ControllerBase
    {
        private readonly InvoiceService _service;

        public InvoicesController(InvoiceService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<ActionResult<List<InvoiceDto>>> GetAllAsync([FromQuery] Guid? customerId)
        {
            var result = await _service.GetAllAsync(customerId);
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
            return Created($"/api/invoices/{created.Id}", created);
        }

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<InvoiceDto>> UpdateAsync(Guid id, [FromBody] CreateInvoiceDto input)
        {
            var updated = await _service.UpdateAsync(id, input);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        // Admin-only delete
        [HttpDelete("{id:guid}")]
        [Authorize(Roles = "Admin")]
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

        [HttpGet("statuses")]
        public ActionResult<IEnumerable<object>> GetStatuses()
        {
            var statuses = Enum.GetValues(typeof(InvoiceStatus))
                .Cast<InvoiceStatus>()
                .Select(s => new
                {
                    name = s.ToString(),
                    value = (int)s
                });

            return Ok(statuses);
        }
    }
}
