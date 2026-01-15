using System;

namespace Invo.Data
{
    public class InvoiceStatusHistory
    {
        public Guid Id { get; set; }
        public Guid InvoiceId { get; set; }

        public InvoiceStatus OldStatus { get; set; }
        public InvoiceStatus NewStatus { get; set; }

        public DateTime ChangedAt { get; set; }
        public string ChangedBy { get; set; } = string.Empty;

        public Invoice Invoice { get; set; } = null!;
    }
}
