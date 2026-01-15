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

        public List<InvoiceTaxBreakdownDto> TaxBreakdown { get; set; } = new();
    }

}
