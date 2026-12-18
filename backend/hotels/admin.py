from django.contrib import admin
from .models import Room, RoomType, Booking, Amenity, Review, RoomImage


class RoomImageInline(admin.TabularInline):
    model   = RoomImage
    extra   = 3          # show 3 blank slots for new uploads
    fields  = ('image', 'caption', 'order')
    ordering = ('order',)


class RoomTypeAdmin(admin.ModelAdmin):
    list_display  = ('name', 'base_price', 'capacity')
    search_fields = ('name',)


class RoomAdmin(admin.ModelAdmin):
    list_display  = ('room_number', 'room_type', 'status')
    list_filter   = ('status', 'room_type')
    search_fields = ('room_number',)
    inlines       = [RoomImageInline]   # ← manage gallery images right inside Room admin


class ReviewAdmin(admin.ModelAdmin):
    list_display = ('user', 'room', 'rating', 'created_at')
    list_filter  = ('rating',)


@admin.register(RoomImage)
class RoomImageAdmin(admin.ModelAdmin):
    list_display  = ('room', 'caption', 'order', 'uploaded_at')
    list_filter   = ('room',)
    ordering      = ('room', 'order')


admin.site.register(RoomType, RoomTypeAdmin)
admin.site.register(Room, RoomAdmin)
admin.site.register(Amenity)
admin.site.register(Review, ReviewAdmin)