using System;

namespace Invo.DTo
{
    public class UpdateInvoiceDto : CreateInvoiceDto
    {
        public Guid Id { get; set; }
    }
}
