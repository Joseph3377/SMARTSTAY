from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Room
from .ai_logic import calculate_smart_pricing

@receiver(post_save, sender=Room)
def update_pricing_on_save(sender, instance, created, **kwargs):
    # Prevent infinite loops
    if getattr(instance, '_updating_pricing', False):
        return

    # Don't overwrite the price the admin just set when creating a new room
    if created:
        return

    # Call your AI logic
    calculate_smart_pricing()