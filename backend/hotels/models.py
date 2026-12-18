from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator


class Amenity(models.Model):
    name = models.CharField(max_length=50)
    icon = models.CharField(max_length=10, default="✨",
                            help_text="Emoji icon for the frontend (e.g. 📶, 📺, ❄️)")

    def __str__(self):
        return self.name

    class Meta:
        verbose_name_plural = 'Amenities'


class RoomType(models.Model):
    name        = models.CharField(max_length=100)
    description = models.TextField()
    capacity    = models.IntegerField()
    base_price  = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    amenities   = models.ManyToManyField(Amenity, blank=True)
    view_type   = models.CharField(max_length=100, blank=True, null=True,
                                   help_text="e.g., Ocean View, City Skyline")
    bed_type    = models.CharField(max_length=100, blank=True, null=True,
                                   help_text="e.g., 1 King Bed, 2 Twin Beds")

    def __str__(self):
        return self.name


class Room(models.Model):
    STATUS_CHOICES = (
        ('available',   'Available'),
        ('booked',      'Booked'),
        ('maintenance', 'Maintenance'),
    )
    room_number   = models.CharField(max_length=10, unique=True)
    room_type     = models.ForeignKey(RoomType, on_delete=models.CASCADE)
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='available')
    current_price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    image         = models.ImageField(upload_to='rooms/', null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.current_price:
            self.current_price = self.room_type.base_price
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Room {self.room_number}"


class RoomImage(models.Model):
    room      = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='images')
    image     = models.ImageField(upload_to='rooms/')
    caption   = models.CharField(max_length=100, blank=True, default='')
    order     = models.PositiveIntegerField(default=0, help_text="Display order (0 = first)")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'uploaded_at']

    def __str__(self):
        return f"Room {self.room.room_number} — image #{self.order}"


class Booking(models.Model):
    STATUS_CHOICES = (
        ('Pending',    'Pending'),      # payment intent created, not yet paid
        ('Upcoming',   'Upcoming'),     # payment confirmed by Stripe webhook
        ('Checked In', 'Checked In'),
        ('Completed',  'Completed'),
        ('Cancelled',  'Cancelled'),
    )

    # ── Stripe payment tracking ───────────────────────────────
    # Stored when the PaymentIntent is created so the webhook can
    # look up the right booking when Stripe sends payment.succeeded.
    stripe_payment_intent_id = models.CharField(
        max_length=200,
        blank=True,
        null=True,
        unique=True,
        db_index=True,
        help_text="Stripe PaymentIntent ID (pi_xxx). Set on intent creation, used by webhook.",
    )
    payment_status = models.CharField(
        max_length=20,
        default='pending',
        help_text="pending | paid | failed",
    )
    # ─────────────────────────────────────────────────────────

    user         = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    room         = models.ForeignKey(Room, on_delete=models.CASCADE)
    check_in     = models.DateField()
    check_out    = models.DateField()
    total_price  = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    guest_name   = models.CharField(max_length=150, default="Unknown")
    phone_number = models.CharField(max_length=20, default="0000000000")
    ic_or_passport = models.CharField(max_length=50, blank=True, null=True, help_text="Guest IC or Passport number")
    created_at   = models.DateTimeField(auto_now_add=True)
    status       = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')

    def __str__(self):
        return f"{self.user.username if self.user else 'Guest'} - Room {self.room.room_number}"


class Review(models.Model):
    user       = models.ForeignKey(User, on_delete=models.CASCADE)
    room       = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='reviews')
    rating     = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment    = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - Room {self.room.room_number} ({self.rating} Stars)"


class PriceHistory(models.Model):
    room        = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='price_history')
    price       = models.DecimalField(max_digits=8, decimal_places=2)
    recorded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Room {self.room.room_number} — RM {self.price} at {self.recorded_at}"


class Feedback(models.Model):
    CATEGORY_CHOICES = (
        ('general', 'General'),
        ('booking', 'Booking Experience'),
        ('ui',      'Website / App'),
        ('pricing', 'Pricing'),
        ('support', 'Support'),
    )
    user       = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    name       = models.CharField(max_length=100)
    email      = models.EmailField()
    category   = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='general')
    message    = models.TextField()
    rating     = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
         return f"{self.name} — {self.category} ({self.rating}⭐)"
