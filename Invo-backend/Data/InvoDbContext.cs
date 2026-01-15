using Microsoft.EntityFrameworkCore;
using BCrypt.Net;

namespace Invo.Data
{
    public class InvoDbContext : DbContext
    {
        public InvoDbContext(DbContextOptions<InvoDbContext> options)
            : base(options)
        {
        }

        public DbSet<Customer> Customers => Set<Customer>();
        public DbSet<Invoice> Invoices => Set<Invoice>();
        public DbSet<InvoiceLine> InvoiceLines => Set<InvoiceLine>();
        public DbSet<InvoiceStatusHistory> InvoiceStatusHistories => Set<InvoiceStatusHistory>();
        public DbSet<User> Users => Set<User>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // -----------------------
            // Customer
            // -----------------------
            modelBuilder.Entity<Customer>(b =>
            {
                b.ToTable("Customers");
                b.HasKey(c => c.Id);

                b.Property(c => c.Name)
                    .IsRequired()
                    .HasMaxLength(128);

                b.Property(c => c.Email)
                    .HasMaxLength(256);

                b.Property(c => c.Phone)
                    .HasMaxLength(64);

                b.Property(c => c.BillingAddress)
                    .HasMaxLength(512);

                b.HasIndex(c => c.Email)
                    .IsUnique();
            });

            // -----------------------
            // Invoice
            // -----------------------
            modelBuilder.Entity<Invoice>(b =>
            {
                b.ToTable("Invoices");
                b.HasKey(i => i.Id);

                b.Property(i => i.Number)
                    .IsRequired()
                    .HasMaxLength(32);

                b.Property(i => i.Status)
                    .HasConversion<string>()
                    .HasMaxLength(32);

                b.HasOne(i => i.Customer)
                    .WithMany(c => c.Invoices)
                    .HasForeignKey(i => i.CustomerId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            // -----------------------
            // InvoiceLine
            // -----------------------
            modelBuilder.Entity<InvoiceLine>(b =>
            {
                b.ToTable("InvoiceLines");
                b.HasKey(l => l.Id);

                b.Property(l => l.Description)
                    .IsRequired()
                    .HasMaxLength(256);

                b.HasOne(l => l.Invoice)
                    .WithMany(i => i.Lines)
                    .HasForeignKey(l => l.InvoiceId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // -----------------------
            // InvoiceStatusHistory
            // -----------------------
            modelBuilder.Entity<InvoiceStatusHistory>(b =>
            {
                b.ToTable("InvoiceStatusHistory");

                b.HasKey(h => h.Id);

                b.HasOne(h => h.Invoice)
                    .WithMany() // or .WithMany(i => i.StatusHistory) if you add that nav prop
                    .HasForeignKey(h => h.InvoiceId);
            });

            // -------------------------------------------------
            // User for modelBuilder abd Seeding of initial data
            // --------------------------------------------------
            base.OnModelCreating(modelBuilder);

            var pw = BCrypt.Net.BCrypt.HashPassword("Password123");

            modelBuilder.Entity<User>().HasData(
                new User
                {
                    Id = Guid.NewGuid(),
                    Username = "admin1",
                    PasswordHash = pw,
                    Role = UserRole.Admin
                },
                new User
                {
                    Id = Guid.NewGuid(),
                    Username = "admin2",
                    PasswordHash = pw,
                    Role = UserRole.Admin
                },
                new User
                {
                    Id = Guid.NewGuid(),
                    Username = "staff1",
                    PasswordHash = pw,
                    Role = UserRole.Staff
                },
                new User
                {
                    Id = Guid.NewGuid(),
                    Username = "staff2",
                    PasswordHash = pw,
                    Role = UserRole.Staff
                }
            );
        }
    }
}
