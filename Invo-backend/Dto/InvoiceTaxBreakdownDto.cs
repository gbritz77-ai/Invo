namespace Invo.DTo
{
    public class InvoiceTaxBreakdownDto
    {
        public decimal TaxRate { get; set; }         
        public decimal TaxableAmount { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal TotalWithTax { get; set; }
    }
}
