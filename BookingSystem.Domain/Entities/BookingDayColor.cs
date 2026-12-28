using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BookingSystem.Domain.Entities
{
    /// <summary>
    /// Привязка цвета ко дню.
    /// Таблица Booking_DayColor.
    /// </summary>

    [Table("Booking_DayColor")]
    public class BookingDayColor
    {
        [Key]
        [Column(TypeName = "date")]
        public DateTime Day { get; set; }

        [Required, MaxLength(7)]
        public string Color { get; set; } = "";

    }
}
