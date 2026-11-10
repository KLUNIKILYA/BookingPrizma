namespace BookingSystem.Domain.Entities
{
    public class BookingPrepaymentType
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public bool Active { get; set; }
    }
}
