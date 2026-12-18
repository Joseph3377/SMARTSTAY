from rest_framework import serializers
from .models import Room, RoomType, Booking, Amenity, Review, RoomImage

class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ['name', 'icon']

class RoomTypeSerializer(serializers.ModelSerializer):
    # This tells Django to send the actual Amenity details, not just their ID numbers
    amenities = AmenitySerializer(many=True, read_only=True)

    class Meta:
        model = RoomType
        fields = '__all__'

class RoomImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = RoomImage
        fields = ['id', 'image', 'caption', 'order']

    def get_image(self, obj):
        request = self.context.get('request')
        if obj.image:
            url = obj.image.url
            if request:
                return request.build_absolute_uri(url)
            return url
        return None

class RoomSerializer(serializers.ModelSerializer):
    room_type = RoomTypeSerializer(read_only=True)
    images    = RoomImageSerializer(many=True, read_only=True)

    class Meta:
        model = Room
        fields = ['id', 'room_number', 'room_type', 'status', 'current_price', 'image', 'images']

class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = '__all__'

# For admin staff desk — includes all human-readable fields
class AdminBookingSerializer(serializers.ModelSerializer):
    room_number = serializers.CharField(source='room.room_number', read_only=True)
    room_type = serializers.CharField(source='room.room_type.name', read_only=True)

    class Meta:
        model = Booking
        fields = ['id', 'guest_name', 'phone_number', 'ic_or_passport', 'room_number', 'room_type',
                  'check_in', 'check_out', 'total_price', 'status', 'created_at']

class ReviewSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'username', 'rating', 'comment', 'created_at']

#View Booking
class UserBookingSerializer(serializers.ModelSerializer):
    # This pulls the actual room number and type name instead of just the ID
    room_id = serializers.IntegerField(source='room.id', read_only=True)
    room_number = serializers.CharField(source='room.room_number', read_only=True)
    room_type = serializers.CharField(source='room.room_type.name', read_only=True)
    room_current_price = serializers.DecimalField(source='room.current_price', max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Booking
        # FIX: Added status, guest_name, phone_number so Print Receipt and Cancel work correctly
        fields = ['id', 'room_id', 'room_number', 'room_type', 'room_current_price', 'check_in', 'check_out',
                  'total_price', 'status', 'guest_name', 'phone_number', 'ic_or_passport', 'created_at']
