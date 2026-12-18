from django.urls import path
from . import views

urlpatterns = [
    # ── Stripe ───────────────────────────────────────────────
    path('api/webhook/stripe/',                          views.stripe_webhook,          name='stripe-webhook'),
    path('api/bookings/confirm/',                        views.confirm_booking,         name='confirm-booking'),

    # ── Rooms ─────────────────────────────────────────────────
    path('api/rooms/available/',                         views.available_rooms,         name='available-rooms'),
    path('api/rooms/recommended/',                       views.get_recommended_rooms,   name='recommended-rooms'),
    path('api/rooms/<int:room_id>/reviews/',             views.get_room_reviews,        name='get_room_reviews'),
    path('api/rooms/<int:room_id>/availability/',        views.check_room_availability, name='room-availability'),
    path('api/rooms/<int:room_id>/price-history/',       views.room_price_history,      name='room-price-history'),

    # ── Bookings ──────────────────────────────────────────────
    path('api/bookings/create/',                         views.create_booking,          name='create_booking'),
    path('api/my-bookings/',                             views.my_bookings,             name='my_bookings'),
    path('api/bookings/<int:pk>/cancel/',                views.cancel_booking,          name='cancel-booking'),
    path('api/bookings/<int:pk>/modify/',                views.modify_booking,          name='modify-booking'),

    # ── Payment ───────────────────────────────────────────────
    path('api/create-payment-intent/',                   views.create_payment_intent,   name='create_payment_intent'),

    # ── Auth ──────────────────────────────────────────────────
    path('api/register/',                                views.register_user,           name='register'),
    path('api/login/',                                   views.login_user,              name='login'),
    path('api/forgot-password/',                         views.forgot_password,         name='forgot-password'),
    path('api/reset-password/<str:uidb64>/<str:token>/', views.reset_password_confirm,  name='reset-password-confirm'),
    path('api/profile/',                                 views.user_profile,            name='user-profile'),

    # ── Reviews ───────────────────────────────────────────────
    path('api/reviews/create/',                          views.submit_review,           name='submit_review'),

    # ── Hotel stats ───────────────────────────────────────────
    path('api/hotel-stats/',                             views.hotel_stats,             name='hotel_stats'),

    # ── Feedback ──────────────────────────────────────────────
    path('api/feedback/',                                views.submit_feedback,         name='submit-feedback'),
    path('api/feedback/all/',                            views.get_all_feedback,        name='all-feedback'),

    # ── Admin — bookings ──────────────────────────────────────
    path('api/admin/bookings/',                          views.get_all_bookings,        name='admin-bookings'),
    path('api/admin/bookings/<int:pk>/status/',          views.update_booking_status,   name='update-status'),

    # ── Admin — analytics & exports ───────────────────────────
    path('api/admin/analytics/',                         views.get_admin_analytics,     name='admin-analytics'),
    path('api/admin/export/bookings/',                   views.export_bookings_csv,     name='export-bookings'),
    path('api/admin/export/revenue/',                    views.export_revenue_csv,      name='export-revenue'),
    path('api/admin/room-status-summary/',               views.get_room_status_summary, name='room-status-summary'),

    # ── Admin — rooms ─────────────────────────────────────────
    path('api/admin/rooms/',                             views.get_all_rooms_admin,     name='admin-all-rooms'),
    path('api/admin/rooms/<int:pk>/status/',             views.update_room_status,      name='update-room-status'),
    path('api/admin/create-room/',                       views.create_hotel_room,       name='create-room'),
    path('api/admin/edit-room/<int:pk>/',                views.update_hotel_room,       name='edit-room'),
    path('api/admin/delete-room/<int:pk>/',              views.delete_hotel_room,       name='delete-room'),

    # ── Admin — reviews ───────────────────────────────────────
    path('api/admin/reviews/',                           views.get_all_reviews_admin,   name='admin-reviews'),
    path('api/admin/reviews/<int:pk>/delete/',           views.delete_review_admin,     name='delete-review'),

    # ── Admin — staff ─────────────────────────────────────────
    path('api/admin/create-staff/',                      views.create_staff_account,    name='create-staff'),
    path('api/admin/staff/',                             views.list_staff_accounts,     name='list-staff'),
    path('api/admin/staff/<int:pk>/edit/',               views.edit_staff_account,      name='edit-staff'),
    path('api/admin/staff/<int:pk>/delete/',             views.delete_staff_account,    name='delete-staff'),

    # ── Admin — amenities ─────────────────────────────────────
    path('api/admin/amenities/',                         views.list_amenities,          name='list-amenities'),
    path('api/admin/amenities/create/',                  views.create_amenity,          name='create-amenity'),
    path('api/admin/amenities/<int:pk>/delete/',         views.delete_amenity,          name='delete-amenity'),

    # ── Admin — AI pricing ────────────────────────────────────
    path('api/admin/ai-pricing-status/',                 views.get_ai_pricing_status,   name='ai-pricing-status'),
    path('api/admin/trigger-repricing/',                 views.trigger_ai_repricing,    name='trigger-repricing'),

    # ── Room Images (multi-image gallery) ─────────────────────
    path('api/rooms/<int:room_id>/images/',              views.get_room_images,         name='room-images'),
    path('api/rooms/<int:room_id>/images/upload/',       views.upload_room_images,      name='upload-room-images'),
    path('api/room-images/<int:image_id>/delete/',       views.delete_room_image,       name='delete-room-image'),
]
