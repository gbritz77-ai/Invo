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
        public DateTime? DeletedAt { get; set; }

        public bool IsDeleted { get; set; } = false;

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
