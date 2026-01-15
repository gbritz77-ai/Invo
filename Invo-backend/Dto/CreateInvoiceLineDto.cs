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
