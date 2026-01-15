namespace Invo.DTo
{
    public class CreateCustomerDto
    {
        public string Name { get; set; } = string.Empty; 
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? BillingAddress { get; set; }
    }
}
