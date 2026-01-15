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
