import { useState, useEffect } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements } from '@stripe/react-stripe-js'

// ─── Components ───
import { DarkModeStyles, inputStyle, buttonStyle } from './components/DarkModeStyles'
import { SkeletonCard } from './components/SkeletonCard'
import { useTypewriter } from './components/useTypewriter'
import { StarRating } from './components/StarRating'
import { Toast } from './components/Toast'
import { CheckoutForm } from './components/CheckoutForm'
import { BookingConfirmationPage } from './components/BookingConfirmationPage'
import { MonthlyRevenueChart } from './components/MonthlyRevenueChart'
import { ReviewForm } from './components/ReviewForm'
import { AmenityPicker } from './components/AmenityPicker'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
const STRIPE_PUBLIC_KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY || 'pk_test_51TOxkNAIjZfwvrYiBjcb390VS1ARYC3yKVc4clP2nEkVSqwN0b1JByWPXhRszvOIY2Rdq6THhEHxdG3XpgrWkxla00ConrJbgW'
const stripePromise = loadStripe(STRIPE_PUBLIC_KEY)

const getMediaUrl = (image) => {
  if (!image) return ''
  return image.startsWith('http') ? image : `${API_BASE_URL}${image.startsWith('/') ? image : `/${image}`}`
}

// --- MAIN APP COMPONENT ---
export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('smartstay_dark') === 'true')
  // Must be called here — hooks cannot be after early returns
  const typewriterText = useTypewriter(['Driven by Intelligence.', 'Powered by LSTM AI.', 'Your Perfect Stay Awaits.', 'Smart Pricing, Every Night.'])
  const [view, setView] = useState('home') 
  const [user, setUser] = useState(null)
  const [rooms, setRooms] = useState([])
  const [recommendedRooms, setRecommendedRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ occupancy_rate: 0, is_high_demand: false })
  
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [confirmedBooking, setConfirmedBooking] = useState(null) // shown after successful payment
  const [viewingRoom, setViewingRoom] = useState(null)
  const [priceHistory, setPriceHistory] = useState([])
  
  const [bookingForm, setBookingForm] = useState({ guestName: '', phone: '', icOrPassport: '', checkIn: '', checkOut: '' })
  const [searchForm, setSearchForm] = useState({ checkIn: '', checkOut: '', guests: 1 })
  const [, setHasSearched] = useState(false)
  
  const [reviews, setReviews] = useState([])
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '', hoverRating: 0 })
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [feedbackForm, setFeedbackForm] = useState({ name: '', email: '', category: 'general', message: '', rating: 0 })
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false)
  const [adminFeedbacks, setAdminFeedbacks] = useState([])
  const [myBookings, setMyBookings] = useState([])
  const [authData, setAuthData] = useState({ username: '', password: '', email: '' })
  const [resetData, setResetData] = useState({ uid: '', token: '', newPassword: '' });
  const [showAuthPassword, setShowAuthPassword] = useState(false)

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [bookingToModify, setBookingToModify] = useState(null);
  const [bookingToModifyNights, setBookingToModifyNights] = useState(0);
  const [modifyBookingForm, setModifyBookingForm] = useState({ checkIn: '', checkOut: '' });
  
  // STAFF & ADMIN STATES
  const [allBookings, setAllBookings] = useState([]);
  const [staffPage, setStaffPage] = useState(1);
  const [analytics, setAnalytics] = useState({ total_revenue: 0, total_bookings: 0, popular_rooms: [], revenue_this_month: 0, revenue_last_month: 0, bookings_this_month: 0 });
  const [adminTab, setAdminTab] = useState('analytics'); 
  const [amenityList, setAmenityList] = useState([]);
  const [amenityPickerOpen, setAmenityPickerOpen] = useState(false);
  const [editAmenityPickerOpen, setEditAmenityPickerOpen] = useState(false);
  const [newStaff, setNewStaff] = useState({ username: '', email: '', password: '' });
  const [newAmenity, setNewAmenity] = useState({ name: '', icon: '✨' });
  const [amenityLoading, setAmenityLoading] = useState(false);
  const [staffList, setStaffList] = useState([]);
  const [editingStaff, setEditingStaff] = useState(null); // { id, username, email, new_password, is_active }
  const [staffToDelete, setStaffToDelete] = useState(null);
  const [roomToDelete, setRoomToDelete] = useState(null);     // { id, room_number }
  const [reviewToDelete, setReviewToDelete] = useState(null); // { id, username, room_number }
  const [amenityToDelete, setAmenityToDelete] = useState(null); // { id, name }
  
  // 🌟 FORM STATES (Removed room_type_id as backend handles it)
  const [newRoom, setNewRoom] = useState({ room_number: '', price: '', image: null, name: '', view_type: '', description: '', bed_type: '', capacity: 1, amenity_ids: [] });
  const [editingRoom, setEditingRoom] = useState(null);

  // ENHANCEMENT STATES
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({ email: '', current_password: '', new_password: '' });
  const [adminReviews, setAdminReviews] = useState([]);
  const [bookingSearch, setBookingSearch] = useState('');
  const [roomStatusFilter, setRoomStatusFilter] = useState('all');
  const [roomStatusSummary, setRoomStatusSummary] = useState({ total: 0, available: 0, booked: 0, maintenance: 0, occupancy_pct: 0 });
  const [allRoomsAdmin, setAllRoomsAdmin] = useState([]);
  const [availabilityStatus, setAvailabilityStatus] = useState(null); // null | 'checking' | 'available' | 'unavailable'
  const [availabilityError, setAvailabilityError] = useState('');
  const [aiPricing, setAiPricing] = useState(null);
  const [aiPricingLoading, setAiPricingLoading] = useState(false);
  const [aiRepricingLog, setAiRepricingLog] = useState([]);       // history log of runs
  const [roomFilter, setRoomFilter] = useState({ type: 'all', maxPrice: '', amenity: '', sortBy: 'default' });
  const [roomCurrentPage, setRoomCurrentPage] = useState(1);
  const [reviewCurrentPage, setReviewCurrentPage] = useState(1);
  const [homeCurrentPage, setHomeCurrentPage] = useState(1);
  const ROOMS_PER_PAGE = 10;
  const [changingStatusRoomId, setChangingStatusRoomId] = useState(null);

  const handleViewRoom = (room) => {
    setViewingRoom(room)
    fetch(`${API_BASE_URL}/api/rooms/${room.id}/price-history/`)
      .then(res => res.json())
      .then(data => setPriceHistory(data))
      .catch(() => setPriceHistory([]))
  }

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => { setToast({ show: false, message: '', type: 'success' }); }, 3000);
  };

  const fetchRooms = (searchParams = null) => {
    setLoading(true)
    let url = `${API_BASE_URL}/api/rooms/available/`
    if (searchParams && searchParams.checkIn && searchParams.checkOut) {
      url += `?check_in=${searchParams.checkIn}&check_out=${searchParams.checkOut}&guests=${searchParams.guests}`
      setHasSearched(true)
    } else {
      setHasSearched(false)
    }
    fetch(url)
      .then(res => res.json())
      .then(data => { setRooms(data); setLoading(false); })
      .catch(err => console.error(err))
  }

  const fetchRecommendations = (token) => {
    fetch(`${API_BASE_URL}/api/rooms/recommended/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setRecommendedRooms(data); })
      .catch(err => console.error(err));
  }

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchForm.checkIn && searchForm.checkOut) {
      fetchRooms(searchForm);
    } else {
      showToast("Please select both Check-in and Check-out dates.", "error");
    }
  }

  const fetchStats = () => {
    fetch(`${API_BASE_URL}/api/hotel-stats/`)
      .then(res => res.json()).then(data => setStats(data)).catch(err => console.error(err))
  }

  const fetchMyBookings = (token) => {
    fetch(`${API_BASE_URL}/api/my-bookings/`, { headers: { 'Authorization': `Token ${token}` } })
    .then(res => res.json()).then(data => setMyBookings(data)).catch(err => console.error(err))
  }

  const fetchAllBookings = () => {
    fetch(`${API_BASE_URL}/api/admin/bookings/`, { headers: { 'Authorization': `Token ${user?.token}` } })
    .then(res => res.json()).then(data => setAllBookings(data)).catch(err => console.error(err))
  }

  const fetchAnalytics = (token) => {
    const tok = token || user?.token;
    fetch(`${API_BASE_URL}/api/admin/analytics/`, { headers: { 'Authorization': `Token ${tok}` } })
    .then(res => res.json())
    .then(data => {
      if (data && data.total_bookings !== undefined) setAnalytics(data);
      else console.error('Analytics API error:', data);
    })
    .catch(err => console.error(err))
  }

  const handleUpdateStatus = (bookingId, newStatus) => {
    fetch(`${API_BASE_URL}/api/admin/bookings/${bookingId}/status/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ status: newStatus })
    })
    .then(async res => {
      if (res.ok) {
        showToast(`Guest successfully marked as ${newStatus}!`, "success");
        fetchAllBookings(); fetchStats();       
      } else {
        showToast("Failed to update status.", "error");
      }
    })
  }

  const handleCreateAmenity = (e) => {
    e.preventDefault();
    if (!newAmenity.name.trim()) { showToast('Please enter an amenity name.', 'error'); return; }
    setAmenityLoading(true);
    fetch(`${API_BASE_URL}/api/admin/amenities/create/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ name: newAmenity.name.trim(), icon: newAmenity.icon || '✨' })
    }).then(r => r.json()).then(data => {
      setAmenityLoading(false);
      if (data.error) { showToast(data.error, 'error'); return; }
      showToast(`✨ "${data.name}" added!`, 'success');
      setNewAmenity({ name: '', icon: '✨' });
      fetchAmenities(user.token);
    }).catch(() => { setAmenityLoading(false); showToast('Failed to add amenity.', 'error'); });
  };

  const handleDeleteAmenity = (id, name) => {
    setAmenityToDelete({ id, name });
  };
  const confirmDeleteAmenity = () => {
    const { id } = amenityToDelete;
    fetch(`${API_BASE_URL}/api/admin/amenities/${id}/delete/`, {
      method: 'DELETE', headers: { 'Authorization': `Token ${user.token}` }
    }).then(r => r.json()).then(data => {
      showToast(data.message || 'Deleted', 'success');
      setAmenityToDelete(null);
      fetchAmenities(user.token);
    });
  };

  const handleCreateStaff = (e) => {
    e.preventDefault();
    fetch(`${API_BASE_URL}/api/admin/create-staff/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify(newStaff)
    }).then(async res => {
      const data = await res.json();
      if (res.ok) { showToast(data.message, "success"); setNewStaff({ username: '', email: '', password: '' }); } 
      else { showToast(data.error, "error"); }
    });
  };

  // 🌟 REWRITTEN: CREATE ROOM WITH DROPDOWNS
  const handleCreateRoom = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('room_number', newRoom.room_number);
    formData.append('price', newRoom.price);
    formData.append('name', newRoom.name);
    formData.append('view_type', newRoom.view_type);
    formData.append('description', newRoom.description);
    formData.append('bed_type', newRoom.bed_type);
    formData.append('capacity', newRoom.capacity);
    if (newRoom.image) formData.append('image', newRoom.image);
    (newRoom.amenity_ids || []).forEach(id => formData.append('amenity_ids[]', id));

    fetch(`${API_BASE_URL}/api/admin/create-room/`, {
      method: 'POST', headers: { 'Authorization': `Token ${user.token}` }, body: formData
    }).then(async res => {
      const data = await res.json();
      if (res.ok) { 
        showToast(data.message, "success"); 
        setNewRoom({ room_number: '', price: '', image: null, name: '', view_type: '', description: '', bed_type: '', capacity: 1, amenity_ids: [] }); setAmenityPickerOpen(false); 
        fetchRooms(); 
      } else { 
      showToast(`Error: ${data.error || "Failed to create room."}`, "error");
      }
    });
  };

  // 🌟 REWRITTEN: UPDATE ROOM WITH DROPDOWNS
  const handleUpdateRoom = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('price', editingRoom.current_price);
    formData.append('name', editingRoom.room_type.name);
    formData.append('view_type', editingRoom.room_type.view_type || '');
    formData.append('description', editingRoom.room_type.description || '');
    formData.append('bed_type', editingRoom.room_type.bed_type || '');
    formData.append('capacity', editingRoom.room_type.capacity || 1);
    if (editingRoom.newImageFile) formData.append('image', editingRoom.newImageFile);
    (editingRoom.amenity_ids || []).forEach(id => formData.append('amenity_ids[]', id));

    fetch(`${API_BASE_URL}/api/admin/edit-room/${editingRoom.id}/`, {
      method: 'PUT', headers: { 'Authorization': `Token ${user.token}` }, body: formData
    }).then(async res => {
      const data = await res.json();
      if (res.ok) { showToast(data.message, "success"); setEditingRoom(null); setEditAmenityPickerOpen(false); fetchRooms(); } 
      else { showToast("Failed to update room.", "error"); }
    });
  };
  
  // DELETE ROOM
  const handleDeleteRoom = (roomId, roomNumber) => {
    setRoomToDelete({ id: roomId, room_number: roomNumber });
  };
  const confirmDeleteRoom = () => {
    const { id } = roomToDelete;
    fetch(`${API_BASE_URL}/api/admin/delete-room/${id}/`, {
      method: 'DELETE', headers: { 'Authorization': `Token ${user.token}` }
    }).then(async res => {
      const data = await res.json();
      if (res.ok) { showToast(data.message, "success"); setRoomToDelete(null); fetchRooms(); fetchAllRoomsAdmin(user.token, roomStatusFilter); } 
      else { showToast(data.error || "Failed to delete room.", "error"); }
    }).catch(err => console.error(err));
  };

  const handleResetPassword = (e) => {
    e.preventDefault();
    fetch(`${API_BASE_URL}/api/reset-password/${resetData.uid}/${resetData.token}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: resetData.newPassword })
    })
    .then(async res => {
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, "success");
        setView('login');
        window.history.pushState({}, '', '/'); // Remove the ugly token from the URL bar!
      } else {
        showToast(data.error || "Failed to reset password.", "error");
      }
    }).catch(err => console.error(err));
  }

  useEffect(() => {
    fetchRooms(); fetchStats();
    const savedUser = localStorage.getItem('user'); 
    if (savedUser) setUser(JSON.parse(savedUser));

    // 🌟 THE FIX: Look for URL Query Parameters instead of the pathname
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('reset') === 'true') {
      setResetData({ 
        uid: searchParams.get('uid'), 
        token: searchParams.get('token'), 
        newPassword: '' 
      });
      setView('reset'); // Switch to the reset password screen!
    }
  }, [])

  useEffect(() => {
    if (viewingRoom) {
      fetch(`${API_BASE_URL}/api/rooms/${viewingRoom.id}/reviews/`)
        .then(res => res.json()).then(data => setReviews(data)).catch(err => console.error(err))
    }
  }, [viewingRoom])

  useEffect(() => { 
    if (user && user.token) { 
      fetchMyBookings(user.token);
      fetchRecommendations(user.token);
      if (user.is_superuser) { fetchAnalytics(user.token); fetchRoomStatusSummary(user.token); fetchAiPricingStatus(user.token); } 
    } 
  }, [user])

  const handleAuth = (type) => {
    fetch(`${API_BASE_URL}/api/${type}/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(authData)
    })
    .then(res => res.json())
    .then(data => {
      if (data.token) { 
        setUser(data); 
        localStorage.setItem('user', JSON.stringify(data)); 
        setView('home'); 
        showToast(`Welcome ${type === 'login' ? 'back' : ''}!`, "success");
      } 
      else { showToast(data.error || "Authentication failed", "error") }
    })
  }

  // ENHANCEMENT: New fetch functions
  const fetchProfile = (token) => {
    fetch(`${API_BASE_URL}/api/profile/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => { setProfile(data); setProfileForm({ email: data.email, current_password: '', new_password: '' }); });
  };
  const fetchAdminReviews = (token) => {
    fetch(`${API_BASE_URL}/api/admin/reviews/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => setAdminReviews(Array.isArray(data) ? data : []));
  };
  const fetchAllRoomsAdmin = (token, statusFilter = 'all') => {
    const url = statusFilter !== 'all' ? `${API_BASE_URL}/api/admin/rooms/?status=${statusFilter}` : `${API_BASE_URL}/api/admin/rooms/`;
    fetch(url, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => setAllRoomsAdmin(Array.isArray(data) ? data : []));
  };
  const fetchRoomStatusSummary = (token) => {
    fetch(`${API_BASE_URL}/api/admin/room-status-summary/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => setRoomStatusSummary(data));
  };
  const handleSaveProfile = (e) => {
    e.preventDefault();
    const body = { email: profileForm.email };
    const isEmailChanged = profile && profileForm.email !== profile.email;
    if ((isEmailChanged || profileForm.new_password) && !profileForm.current_password) {
      showToast('Please enter your current password to update email or password.', 'error');
      return;
    }
    if (profileForm.current_password) {
      body.current_password = profileForm.current_password;
    }
    if (profileForm.new_password) {
      body.new_password = profileForm.new_password;
    }
    fetch(`${API_BASE_URL}/api/profile/`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify(body)
    }).then(r => r.json()).then(data => {
      if (data.error) { showToast(data.error, 'error'); return; }
      showToast('Profile updated!', 'success');
      const token = data.new_token || user.token;
      if (data.new_token) {
        const updatedUser = { ...user, token: data.new_token };
        setUser(updatedUser); localStorage.setItem('user', JSON.stringify(updatedUser));
      }
      fetchProfile(token);
    });
  };
  const handleDeleteReview = (reviewId, username, roomNumber) => {
    setReviewToDelete({ id: reviewId, username, room_number: roomNumber });
  };
  const confirmDeleteReview = () => {
    const { id } = reviewToDelete;
    fetch(`${API_BASE_URL}/api/admin/reviews/${id}/delete/`, {
      method: 'DELETE', headers: { 'Authorization': `Token ${user.token}` }
    }).then(r => r.json()).then(data => {
      showToast(data.message || 'Deleted', 'success');
      setReviewToDelete(null);
      fetchAdminReviews(user.token);
    });
  };
  const handleToggleRoomStatus = (roomId, currentStatus) => {
    const nextStatus = currentStatus === 'maintenance' ? 'available' : 'maintenance';
    fetch(`${API_BASE_URL}/api/admin/rooms/${roomId}/status/`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ status: nextStatus })
    }).then(r => r.json()).then(data => {
      showToast(data.message || 'Status updated', 'success');
      fetchAllRoomsAdmin(user.token, roomStatusFilter);
      fetchRoomStatusSummary(user.token);
    });
  };
  const handleChangeRoomStatus = (roomId, newStatus) => {
    fetch(`${API_BASE_URL}/api/admin/rooms/${roomId}/status/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ status: newStatus })
    })
      .then(r => r.json().then(data => ({ ok: r.ok, data })))
      .then(({ ok, data }) => {
        setChangingStatusRoomId(null);
        if (ok) {
          showToast(data.message || `Status changed to ${newStatus}`, 'success');
          fetchAllRoomsAdmin(user.token, roomStatusFilter);
          fetchRoomStatusSummary(user.token);
        } else {
          showToast(data.error || 'Failed to update status', 'error');
        }
      })
      .catch(() => { setChangingStatusRoomId(null); showToast('Network error - could not update status', 'error'); });
  };

  // ── Availability check — called when both dates are set ──
  const checkAvailability = (checkIn, checkOut, roomId) => {
    if (!checkIn || !checkOut || !roomId) return;
    setAvailabilityStatus('checking');
    setAvailabilityError('');
    fetch(`${API_BASE_URL}/api/rooms/${roomId}/availability/?check_in=${checkIn}&check_out=${checkOut}`)
      .then(r => r.json())
      .then(data => {
        if (data.available) {
          setAvailabilityStatus('available');
        } else {
          setAvailabilityStatus('unavailable');
          setAvailabilityError(data.reason || 'Room not available for these dates.');
        }
      })
      .catch(() => {
        setAvailabilityStatus(null);
        setAvailabilityError('Could not verify availability. Please try again.');
      });
  };

  // ── Print receipt handler — opens a dedicated print window ──
  const handlePrintReceipt = (booking) => {
    const nights = Math.round((new Date(booking.check_out) - new Date(booking.check_in)) / (1000 * 60 * 60 * 24));
    const issueDate = new Date().toLocaleDateString('en-MY', { day: '2-digit', month: 'long', year: 'numeric' });
    const checkInFmt = new Date(booking.check_in).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });
    const checkOutFmt = new Date(booking.check_out).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' });
    const bookingId = String(booking.id).padStart(5, '0');
    const statusColor = booking.status === 'Completed' ? '#166534' : booking.status === 'Checked In' ? '#1d4ed8' : '#854d0e';
    const statusBg = booking.status === 'Completed' ? '#dcfce7' : booking.status === 'Checked In' ? '#dbeafe' : '#fef9c3';

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Receipt #${bookingId} — SmartStay.AI</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; color: #0f172a; padding: 40px; max-width: 740px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #0f172a; padding-bottom: 20px; margin-bottom: 28px; }
    .logo { font-size: 28px; font-weight: 900; letter-spacing: -1px; }
    .logo span { color: #2563eb; }
    .tagline { color: #64748b; font-size: 12px; margin-top: 5px; }
    .receipt-meta { text-align: right; }
    .receipt-meta h2 { font-size: 22px; font-weight: 800; }
    .receipt-meta p { color: #64748b; font-size: 12px; margin-top: 3px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 28px; }
    .info-block label { font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; display: block; margin-bottom: 7px; }
    .info-block .name { font-size: 16px; font-weight: 700; }
    .info-block .sub { font-size: 13px; color: #475569; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead tr { background: #0f172a; color: white; }
    th { padding: 11px 14px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    th:not(:first-child) { text-align: center; }
    th:last-child { text-align: right; }
    td { padding: 15px 14px; font-size: 13px; border-bottom: 1px solid #e2e8f0; }
    td:not(:first-child) { text-align: center; }
    td:last-child { text-align: right; font-weight: 700; }
    .room-name { font-weight: 700; font-size: 14px; }
    .room-sub { color: #64748b; font-size: 11px; margin-top: 2px; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 30px; }
    .totals-box { width: 290px; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; }
    .totals-final { display: flex; justify-content: space-between; padding: 12px 0; font-size: 18px; font-weight: 900; color: #0f172a; }
    .paid-badge { background: #dcfce7; color: #166534; padding: 8px 12px; border-radius: 6px; font-size: 12px; font-weight: bold; text-align: center; margin-top: 4px; }
    .footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e2e8f0; padding-top: 16px; }
    .footer-note { font-size: 11px; color: #94a3b8; line-height: 1.6; }
    .status-badge { padding: 5px 14px; border-radius: 20px; font-size: 12px; font-weight: bold; background: ${statusBg}; color: ${statusColor}; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="logo">SMARTSTAY<span>.AI</span></div>
      <div class="tagline">Malacca, Malaysia · +60 12-345 6789 · hello@smartstay.ai</div>
    </div>
    <div class="receipt-meta">
      <h2>RECEIPT</h2>
      <p>Booking #${bookingId}</p>
      <p>Issued: ${issueDate}</p>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-block">
      <label>Billed To</label>
      <div class="name">${booking.guest_name}</div>
      <div class="sub">${booking.phone_number || ''}</div>
      <div class="sub">ID/Passport: ${booking.ic_or_passport || 'N/A'}</div>
    </div>
    <div class="info-block">
      <label>Property</label>
      <div class="name">SmartStay.AI Hotel</div>
      <div class="sub">Malacca, Malaysia</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Check-In</th>
        <th>Check-Out</th>
        <th>Nights</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div class="room-name">${booking.room_type}</div>
          <div class="room-sub">Room ${booking.room_number} · AI Dynamic Pricing</div>
        </td>
        <td>${checkInFmt}</td>
        <td>${checkOutFmt}</td>
        <td>${nights}</td>
        <td>RM ${booking.total_price}</td>
      </tr>
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-box">
      <div class="totals-row"><span>Subtotal</span><span>RM ${booking.total_price}</span></div>
      <div class="totals-row"><span>Tax (0% — SST exempt)</span><span>RM 0.00</span></div>
      <div class="totals-final"><span>Total Paid</span><span>RM ${booking.total_price}</span></div>
      <div class="paid-badge">✓ Paid via Stripe · ${issueDate}</div>
    </div>
  </div>

  <div class="footer">
    <div class="footer-note">
      SmartStay.AI · Powered by AI Dynamic Pricing<br/>
      This is an official payment receipt. Please retain for your records.
    </div>
    <div class="status-badge">${booking.status}</div>
  </div>

  <script>window.onload = function(){ window.print(); window.onafterprint = function(){ window.close(); }; }</script>
</body>
</html>`;

    const printWindow = window.open('', '_blank', 'width=800,height=700');
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // ── CSV Export handlers ──
  const handleExportCSV = (type) => {
    const url = type === 'bookings'
      ? `${API_BASE_URL}/api/admin/export/bookings/`
      : `${API_BASE_URL}/api/admin/export/revenue/`;
    const filename = type === 'bookings' ? 'smartstay_bookings.csv' : 'smartstay_revenue_summary.csv';

    fetch(url, { headers: { 'Authorization': `Token ${user.token}` } })
      .then(r => {
        if (!r.ok) throw new Error('Export failed');
        return r.blob();
      })
      .then(blob => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        showToast(`${filename} downloaded!`, 'success');
      })
      .catch(() => showToast('Export failed. Please try again.', 'error'));
  };

  // ── AI Pricing handlers ──
  const fetchAiPricingStatus = (token) => {
    setAiPricingLoading(true);
    fetch(`${API_BASE_URL}/api/admin/ai-pricing-status/`, {
      headers: { 'Authorization': `Token ${token}` }
    })
      .then(r => r.json())
      .then(data => { setAiPricing(data); setAiPricingLoading(false); })
      .catch(() => setAiPricingLoading(false));
  };

  const handleTriggerRepricing = () => {
    setAiPricingLoading(true);
    const startTime = new Date();
    fetch(`${API_BASE_URL}/api/admin/trigger-repricing/`, {
      method: 'POST',
      headers: { 'Authorization': `Token ${user.token}` }
    })
      .then(r => r.json())
      .then(data => {
        if (data.error) { showToast(data.error, 'error'); setAiPricingLoading(false); return; }
        setAiPricing(data);
        setAiPricingLoading(false);
        // Log this run into repricing history
        setAiRepricingLog(prev => [{
          time: startTime.toLocaleString('en-MY', { hour12: true }),
          multiplier: data.multiplier,
          action: data.action,
          composite: data.composite_score,
          trend: data.demand_trend,
          triggeredBy: user.username,
        }, ...prev].slice(0, 10)); // keep last 10
        showToast('✅ AI repricing applied to all rooms!', 'success');
        fetchRooms();
        fetchAllRoomsAdmin(user.token, 'all');
      })
      .catch(() => setAiPricingLoading(false));
  };

  // ── Staff management handlers ──
  const fetchAmenities = (token) => {
    fetch(`${API_BASE_URL}/api/admin/amenities/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => setAmenityList(Array.isArray(data) ? data : []));
  };

  const fetchStaffList = (token) => {
    fetch(`${API_BASE_URL}/api/admin/staff/`, { headers: { 'Authorization': `Token ${token}` } })
      .then(r => r.json()).then(data => setStaffList(Array.isArray(data) ? data : []));
  };
  const handleEditStaff = (e) => {
    e.preventDefault();
    fetch(`${API_BASE_URL}/api/admin/staff/${editingStaff.id}/edit/`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ email: editingStaff.email, new_password: editingStaff.new_password, is_active: editingStaff.is_active })
    }).then(r => r.json()).then(data => {
      if (data.error) { showToast(data.error, 'error'); return; }
      showToast(data.message, 'success');
      setEditingStaff(null);
      fetchStaffList(user.token);
    });
  };
  const handleToggleStaffActive = (staffMember) => {
    fetch(`${API_BASE_URL}/api/admin/staff/${staffMember.id}/edit/`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ is_active: !staffMember.is_active })
    }).then(r => r.json()).then(data => {
      if (data.error) { showToast(data.error, 'error'); return; }
      showToast(data.message, 'success');
      fetchStaffList(user.token);
    });
  };
  const handleDeleteStaff = () => {
    fetch(`${API_BASE_URL}/api/admin/staff/${staffToDelete.id}/delete/`, {
      method: 'DELETE', headers: { 'Authorization': `Token ${user.token}` }
    }).then(r => r.json()).then(data => {
      showToast(data.message || 'Deleted', 'success');
      setStaffToDelete(null);
      fetchStaffList(user.token);
    });
  };

  // Persist dark mode
  useEffect(() => { localStorage.setItem('smartstay_dark', darkMode); }, [darkMode]);

  // Reset authData when switching auth views
  useEffect(() => {
    if (['login', 'register', 'forgot'].includes(view)) {
      setAuthData({ username: '', password: '', email: '' });
    }
  }, [view]);

  const logout = () => { 
    setUser(null); 
    setRecommendedRooms([]); setMyBookings([]); setAllBookings([]); setAnalytics({ total_revenue: 0, total_bookings: 0, popular_rooms: [] });
    setAuthData({ username: '', password: '', email: '' });
    localStorage.removeItem('user'); 
    setView('home'); 
    showToast("Logged out successfully.", "success");
  }

  const handleSubmitReview = (e) => {
    e.preventDefault()
    if (!reviewForm.comment.trim()) { showToast('Please write a comment.', 'error'); return; }
    setReviewSubmitting(true)
    fetch(`${API_BASE_URL}/api/reviews/create/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${user.token}` },
      body: JSON.stringify({ room_id: viewingRoom.id, rating: reviewForm.rating, comment: reviewForm.comment })
    }).then(async res => {
      setReviewSubmitting(false)
      const data = await res.json()
      if (res.ok) {
        showToast('⭐ Thank you for your review!', 'success')
        setReviewForm({ rating: 5, comment: '', hoverRating: 0 })
        fetch(`${API_BASE_URL}/api/rooms/${viewingRoom.id}/reviews/`).then(r => r.json()).then(d => setReviews(d))
      } else {
        showToast(data.error || 'Failed to submit review.', 'error')
      }
    }).catch(() => { setReviewSubmitting(false); showToast('Network error.', 'error'); })
  }

  const handleCancelBooking = (bookingId) => { setBookingToCancel(bookingId); }

  const handleModifyBooking = (booking) => {
    setBookingToCancel(null);
    setBookingToModify(booking);
    setBookingToModifyNights(Math.max(Math.round((new Date(booking.check_out) - new Date(booking.check_in)) / (1000 * 60 * 60 * 24)), 1));
    setModifyBookingForm({
      checkIn: booking.check_in,
      checkOut: booking.check_out,
    });
  }

  const confirmCancelBooking = () => {
    if (!bookingToCancel) return;
    fetch(`${API_BASE_URL}/api/bookings/${bookingToCancel}/cancel/`, {
      method: 'DELETE', headers: { 'Authorization': `Token ${user.token}` }
    }).then(async res => {
      const data = await res.json();
      if (res.ok) {
        showToast("Booking cancelled successfully!", "success"); setBookingToCancel(null); 
        fetchMyBookings(user.token); fetchRooms(); fetchStats();      
      } else {
        showToast(data.error || "Failed to cancel booking.", "error"); setBookingToCancel(null);
      }
    }).catch(err => { console.error(err); setBookingToCancel(null); });
  }

  const confirmModifyBooking = () => {
    if (!bookingToModify) return;
    fetch(`${API_BASE_URL}/api/bookings/${bookingToModify.id}/modify/`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${user.token}`,
      },
      body: JSON.stringify({
        check_in: modifyBookingForm.checkIn,
      })
    }).then(async res => {
      const data = await res.json();
      if (res.ok) {
        showToast("Booking dates updated successfully!", "success");
        setBookingToModify(null);
        fetchMyBookings(user.token);
        fetchRooms();
        fetchStats();
      } else {
        showToast(data.error || "Failed to update booking.", "error");
      }
    }).catch(err => { console.error(err); setBookingToModify(null); });
  }

  const handleForgotPassword = (e) => {
    e.preventDefault();
    
    // Check if they typed an email
    if (!authData.email) {
      showToast("Please enter your email address.", "error");
      return;
    }

    fetch(`${API_BASE_URL}/api/forgot-password/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: authData.email })
    })
    .then(async res => {
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, "success");
        setView('login'); // Send them back to the login screen
      } else {
        showToast("Failed to process request.", "error");
      }
    })
    .catch(err => console.error(err));
  }

  const ToastComponent = () => (
    <div style={{
      position: 'fixed', top: '24px', left: '50%',
      transform: toast.show ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(-80px)',
      opacity: toast.show ? 1 : 0,
      transition: 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s ease',
      backgroundColor: toast.type === 'success' ? '#10b981' : '#ef4444',
      color: 'white', padding: '12px 24px', borderRadius: '50px',
      boxShadow: '0 10px 25px -5px rgba(0,0,0,0.25)',
      zIndex: 99999, fontWeight: 'bold', fontSize: '0.9rem',
      display: 'flex', alignItems: 'center', gap: '10px',
      pointerEvents: toast.show ? 'auto' : 'none',
      whiteSpace: 'nowrap',
    }}>
      {toast.type === 'success' ? '✅' : '⚠️'} {toast.message}
    </div>
  );

  let nights = 0; let totalPrice = 0;
  if (bookingForm.checkIn && bookingForm.checkOut && selectedRoom) {
    const timeDifference = new Date(bookingForm.checkOut).getTime() - new Date(bookingForm.checkIn).getTime();
    nights = timeDifference > 0 ? timeDifference / (1000 * 3600 * 24) : 0;
    totalPrice = nights * selectedRoom.current_price;
  }
  const today = new Date().toISOString().split('T')[0];
  const renderStars = (rating) => '★'.repeat(rating) + '☆'.repeat(5 - rating);

  // =========================================================================
  // 🌟 THE EXECUTIVE ADMIN PORTAL (RENDERS ONLY FOR SUPERUSERS) 🌟
  // =========================================================================
  if (user && user.is_superuser) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: darkMode ? '#0f172a' : '#f1f5f9', fontFamily: "'Inter', sans-serif" }}>
        <DarkModeStyles dark={darkMode} />
        <Toast toast={toast} />
        
        {/* SIDEBAR NAVIGATION */}
        <div style={{ width: '260px', backgroundColor: '#0f172a', color: 'white', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '20px', fontSize: '1.4rem', fontWeight: '900', borderBottom: '1px solid #1e293b' }}>
            SMARTSTAY<span style={{color: '#3b82f6'}}>.ADMIN</span>
          </div>
          
          <div style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 'bold', marginBottom: '10px' }}>Menu</div>
            <button onClick={() => {setAdminTab('analytics'); fetchAnalytics(user.token); fetchRoomStatusSummary(user.token); fetchAiPricingStatus(user.token);}} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'analytics' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>📊 Dashboard</button>
            <button onClick={() => { setAdminTab('aiPricing'); fetchAiPricingStatus(user.token); fetchAllRoomsAdmin(user.token, 'all'); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'aiPricing' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>🤖 AI Pricing Engine</button>
            <button onClick={() => { setAdminTab('addRoom'); fetchAmenities(user.token); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'addRoom' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>🛏️ Deploy Rooms</button>
            <button onClick={() => {setAdminTab('manageRooms'); fetchRooms(); fetchAllRoomsAdmin(user.token, 'all'); setRoomStatusFilter('all'); setRoomCurrentPage(1); fetchAmenities(user.token);}} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'manageRooms' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>✏️ Manage Rooms</button>
            <button onClick={() => { setAdminTab('addStaff'); fetchStaffList(user.token); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'addStaff' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>🧑‍💼 Staff Accounts</button>
            <button onClick={() => { setAdminTab('reviews'); fetchAdminReviews(user.token); setReviewCurrentPage(1); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'reviews' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>⭐ Review Moderation</button>
            <button onClick={() => { setAdminTab('amenities'); fetchAmenities(user.token); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'amenities' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>✨ Amenities</button>
            <button onClick={() => { setAdminTab('feedback'); fetch(`${API_BASE_URL}/api/feedback/all/`, { headers: { 'Authorization': `Token ${user.token}` } }).then(r => r.json()).then(setAdminFeedbacks); }} style={{ textAlign: 'left', padding: '12px', background: adminTab === 'feedback' ? '#2563eb' : 'transparent', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>💬 Feedback</button>
          </div>
          
          <div style={{ padding: '20px', borderTop: '1px solid #1e293b' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'white' }}>{user.username}</span>
              <button onClick={() => setDarkMode(d => !d)} className="dark-toggle" title="Toggle Dark Mode" style={{ background: 'none', border: '1px solid #334155', borderRadius: '6px', padding: '5px 9px', cursor: 'pointer', fontSize: '1rem' }}>{darkMode ? '☀️' : '🌙'}</button>
            </div>
            <button onClick={logout} style={{ width: '100%', padding: '8px 12px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem' }}>Logout</button>
          </div>
        </div>

        {/* MAIN ADMIN CONTENT AREA */}
        <div style={{ flex: 1, padding: '40px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
             <h2 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-primary)' }}>
               {adminTab === 'analytics' ? 'Executive Analytics' : adminTab === 'aiPricing' ? '🤖 AI Pricing Engine' : adminTab === 'addRoom' ? 'Deploy New Room' : adminTab === 'manageRooms' ? 'Manage Inventory' : adminTab === 'reviews' ? 'Review Moderation' : adminTab === 'amenities' ? 'Amenity Management' : adminTab === 'feedback' ? 'User Feedback' : 'Staff Management'}
             </h2>
          </div>

          {/* TAB 1: ANALYTICS DASHBOARD */}
          {adminTab === 'analytics' && (
            <div>

              {/* Export buttons row */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', justifyContent: 'flex-end' }}>
                <button onClick={() => handleExportCSV('bookings')} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 18px', backgroundColor: 'var(--card-bg)', border: '1.5px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-primary)', transition: 'all 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#2563eb'; e.currentTarget.style.color = '#2563eb'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#0f172a'; }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  Export Bookings
                </button>
                <button onClick={() => handleExportCSV('revenue')} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 18px', backgroundColor: '#0f172a', border: '1.5px solid #0f172a', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem', color: 'white', transition: 'all 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#1e293b'; }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#0f172a'; }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  Export Revenue Report
                </button>
              </div>

              <div style={{ display: 'flex', gap: '20px', marginBottom: '30px' }}>
                <div style={{ flex: 1, backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '15px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                  <div style={{ fontSize: '2rem', marginBottom: '10px' }}>💰</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase' }}>Total Revenue</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: '800', color: 'var(--text-primary)' }}>RM {Number(analytics.total_revenue).toLocaleString('en-MY', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                </div>
                <div style={{ flex: 1, backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '15px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                  <div style={{ fontSize: '2rem', marginBottom: '10px' }}>📅</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase' }}>Total Bookings</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: '800', color: 'var(--text-primary)' }}>{analytics.total_bookings} <span style={{fontSize: '1rem', color: 'var(--text-muted)'}}>stays</span></div>
                </div>
              </div>

              {/* Monthly Revenue Row */}
              <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
                <div style={{ flex: 1, backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '6px' }}>📅 This Month Revenue</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: '900', color: '#10b981' }}>RM {Number(analytics.revenue_this_month).toLocaleString('en-MY', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '4px' }}>{analytics.bookings_this_month} bookings</div>
                </div>
                <div style={{ flex: 1, backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '6px' }}>🕐 Last Month Revenue</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: '900', color: 'var(--text-muted)' }}>RM {Number(analytics.revenue_last_month).toLocaleString('en-MY', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                  <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                    {analytics.revenue_last_month > 0 ? (
                      <span style={{ color: analytics.revenue_this_month >= analytics.revenue_last_month ? '#10b981' : '#ef4444', fontWeight: 'bold' }}>
                        {analytics.revenue_this_month >= analytics.revenue_last_month ? '▲' : '▼'} {Math.abs(Math.round(((analytics.revenue_this_month - analytics.revenue_last_month) / analytics.revenue_last_month) * 100))}% vs last month
                      </span>
                    ) : <span style={{ color: '#94a3b8' }}>No data for last month</span>}
                  </div>
                </div>
              </div>

              {/* Room Status Summary Row */}
              <div style={{ display: 'flex', gap: '15px', marginBottom: '30px' }}>
                <div style={{ flex: 1, backgroundColor: '#dcfce7', padding: '20px', borderRadius: '12px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#166534' }}>{roomStatusSummary.available}</div>
                  <div style={{ fontSize: '0.8rem', color: '#166534', fontWeight: 'bold' }}>AVAILABLE</div>
                </div>
                <div style={{ flex: 1, backgroundColor: '#dbeafe', padding: '20px', borderRadius: '12px', border: '1px solid #bfdbfe', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#1d4ed8' }}>{roomStatusSummary.booked}</div>
                  <div style={{ fontSize: '0.8rem', color: '#1d4ed8', fontWeight: 'bold' }}>BOOKED</div>
                </div>
                <div style={{ flex: 1, backgroundColor: '#fee2e2', padding: '20px', borderRadius: '12px', border: '1px solid #fecaca', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#dc2626' }}>{roomStatusSummary.maintenance}</div>
                  <div style={{ fontSize: '0.8rem', color: '#dc2626', fontWeight: 'bold' }}>MAINTENANCE</div>
                </div>
                <div style={{ flex: 1, backgroundColor: '#0f172a', padding: '20px', borderRadius: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#3b82f6' }}>{roomStatusSummary.occupancy_pct}%</div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 'bold' }}>OCCUPANCY</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

                {/* Revenue by Room Type — horizontal bar chart */}
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '15px', border: '1px solid var(--border)' }}>
                  <h3 style={{ margin: '0 0 20px 0', color: 'var(--text-primary)', fontSize: '1rem' }}>📊 Bookings by Suite Type</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {analytics.popular_rooms.length > 0 ? (() => {
                      const max = Math.max(...analytics.popular_rooms.map(r => r.total));
                      const colors = ['#3b82f6','#10b981','#f59e0b','#8b5cf6','#ef4444'];
                      return analytics.popular_rooms.map((room, i) => (
                        <div key={i}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '5px' }}>
                            <span style={{ fontWeight: '600', color: 'var(--text-secondary)' }}>{room.room__room_type__name || room.room__room_type || 'Suite'}</span>
                            <span style={{ fontWeight: '800', color: colors[i % colors.length] }}>{room.total} stays</span>
                          </div>
                          <div style={{ width: '100%', backgroundColor: 'var(--tag-bg)', height: '10px', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${(room.total / max) * 100}%`, backgroundColor: colors[i % colors.length], height: '100%', borderRadius: '10px', transition: 'width 0.6s ease' }}></div>
                          </div>
                        </div>
                      ));
                    })() : <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>No bookings yet.</div>}
                  </div>
                </div>

                {/* Occupancy donut-style card */}
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '15px', border: '1px solid var(--border)' }}>
                  <h3 style={{ margin: '0 0 20px 0', color: 'var(--text-primary)', fontSize: '1rem' }}>🏨 Room Occupancy Breakdown</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {[
                      { label: 'Booked', value: roomStatusSummary.booked, total: roomStatusSummary.total, color: '#3b82f6', bg: '#dbeafe' },
                      { label: 'Available', value: roomStatusSummary.available, total: roomStatusSummary.total, color: '#10b981', bg: '#dcfce7' },
                      { label: 'Maintenance', value: roomStatusSummary.maintenance, total: roomStatusSummary.total, color: '#f59e0b', bg: '#fef9c3' },
                    ].map(item => (
                      <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', color: item.color, fontSize: '0.9rem', flexShrink: 0 }}>{item.value}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
                            <span style={{ fontWeight: '600', color: 'var(--text-secondary)' }}>{item.label}</span>
                            <span style={{ fontWeight: '700', color: item.color }}>{item.total ? Math.round((item.value / item.total) * 100) : 0}%</span>
                          </div>
                          <div style={{ width: '100%', backgroundColor: 'var(--tag-bg)', height: '8px', borderRadius: '10px', overflow: 'hidden' }}>
                            <div style={{ width: `${item.total ? (item.value / item.total) * 100 : 0}%`, backgroundColor: item.color, height: '100%', borderRadius: '10px' }}></div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: '20px', padding: '12px', backgroundColor: '#0f172a', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '0.85rem', fontWeight: 'bold' }}>TOTAL ROOMS</span>
                    <span style={{ color: 'white', fontSize: '1.4rem', fontWeight: '900' }}>{roomStatusSummary.total}</span>
                  </div>
                </div>

              </div>

              {/* ── AI PRICING ENGINE SHORTCUT ── */}
              <div onClick={() => { setAdminTab('aiPricing'); fetchAiPricingStatus(user.token); fetchAllRoomsAdmin(user.token, 'all'); }}
                style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e1b4b 100%)', borderRadius: '16px', padding: '24px 28px', marginTop: '20px', cursor: 'pointer', border: '1px solid #4c1d95', display: 'flex', justifyContent: 'space-between', alignItems: 'center', transition: 'transform 0.15s ease, box-shadow 0.15s ease' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 30px rgba(139,92,246,0.3)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '1.4rem' }}>🤖</span>
                    <h3 style={{ margin: 0, color: 'white', fontSize: '1.1rem', fontWeight: '800' }}>LSTM Dynamic Pricing Engine</h3>
                  </div>
                  <p style={{ margin: 0, color: '#a78bfa', fontSize: '0.82rem' }}>
                    {aiPricing
                      ? `Last run: ×${aiPricing.multiplier} multiplier · ${aiPricing.action} · ${aiPricing.demand_trend} demand`
                      : '90-day demand history · 14-day rolling window · 8 hidden units'}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  {aiPricing && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.8rem', fontWeight: '900', color: parseFloat(aiPricing.multiplier) > 1 ? '#f87171' : parseFloat(aiPricing.multiplier) < 1 ? '#34d399' : '#fbbf24' }}>×{aiPricing.multiplier}</div>
                      <div style={{ fontSize: '0.72rem', color: '#a78bfa', fontWeight: '600' }}>Current multiplier</div>
                    </div>
                  )}
                  <div style={{ background: '#8b5cf6', color: 'white', borderRadius: '10px', padding: '10px 18px', fontWeight: '800', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>Open Engine →</div>
                </div>
              </div>

              {/* ── MONTHLY REVENUE CHART ── */}
              <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '16px', border: '1px solid var(--border)', padding: '28px', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px 0', fontSize: '1rem', fontWeight: '800' }}>📈 Monthly Revenue & Bookings</h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Last 12 months performance overview</div>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', fontSize: '0.78rem', fontWeight: '600' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#2563eb', display: 'inline-block' }} />Revenue (RM)</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#10b981', display: 'inline-block' }} />Bookings</span>
                  </div>
                </div>
                <MonthlyRevenueChart data={analytics.monthly_chart || []} />
              </div>

            </div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: AI PRICING ENGINE (dedicated full page)
          ═══════════════════════════════════════════════════════ */}
          {adminTab === 'aiPricing' && (
            <div>

              {/* ── Top bar: Run button + scheduler status ── */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px', backgroundColor: '#0f172a', borderRadius: '16px', padding: '20px 28px', border: '1px solid #1e293b' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '1.5rem' }}>🤖</span>
                    <h3 style={{ margin: 0, color: 'white', fontSize: '1.15rem', fontWeight: '800' }}>LSTM Dynamic Pricing Engine</h3>
                    {aiPricing && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: aiPricing.scheduler_active ? '#10b981' : '#ef4444', boxShadow: aiPricing.scheduler_active ? '0 0 8px #10b981' : 'none' }}></div>
                        <span style={{ fontSize: '0.75rem', color: aiPricing.scheduler_active ? '#10b981' : '#ef4444', fontWeight: '700' }}>
                          {aiPricing.scheduler_active ? 'Auto-scheduler active' : 'Manual mode only'}
                        </span>
                      </div>
                    )}
                  </div>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.82rem' }}>
                    Single-layer LSTM · 8 hidden units · 14-day rolling window · 90-day demand history
                    {aiPricing?.server_time && <span style={{ marginLeft: '10px', color: '#475569' }}>· Last checked: {aiPricing.server_time}</span>}
                  </p>
                </div>
                <button onClick={handleTriggerRepricing} disabled={aiPricingLoading}
                  style={{ padding: '13px 28px', background: aiPricingLoading ? '#1e293b' : 'linear-gradient(135deg, #7c3aed, #4f46e5)', color: aiPricingLoading ? '#475569' : 'white', border: 'none', borderRadius: '10px', cursor: aiPricingLoading ? 'not-allowed' : 'pointer', fontWeight: '800', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: aiPricingLoading ? 'none' : '0 4px 20px rgba(124,58,237,0.4)' }}>
                  {aiPricingLoading ? <><span>⏳</span> Running LSTM...</> : <><span>▶</span> Run Repricing Now</>}
                </button>
              </div>

              {aiPricing ? (
                <>
                  {/* ── Row 1: 3 signal cards ── */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    {[
                      { label: 'LSTM Forecast', value: aiPricing.lstm_forecast, color: '#818cf8', bg: '#1e1b4b', desc: 'Predicted demand from RNN', icon: '🧠' },
                      { label: 'Live Occupancy', value: aiPricing.current_occupancy, color: '#34d399', bg: '#064e3b', desc: 'Rooms booked right now', icon: '🏨' },
                      { label: 'Advance Bookings', value: aiPricing.upcoming_demand, color: '#fbbf24', bg: '#451a03', desc: 'Next 14-day bookings', icon: '📅' },
                    ].map(s => (
                      <div key={s.label} style={{ backgroundColor: s.bg, border: `1px solid ${s.color}30`, borderRadius: '14px', padding: '22px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                          <span style={{ fontSize: '1.2rem' }}>{s.icon}</span>
                        </div>
                        <div style={{ fontSize: '2.4rem', fontWeight: '900', color: s.color, marginBottom: '10px', lineHeight: 1 }}>{s.value}%</div>
                        <div style={{ width: '100%', backgroundColor: 'rgba(0,0,0,0.3)', height: '6px', borderRadius: '10px', overflow: 'hidden', marginBottom: '8px' }}>
                          <div style={{ width: `${Math.min(s.value, 100)}%`, backgroundColor: s.color, height: '100%', borderRadius: '10px', transition: 'width 1s ease' }}></div>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.desc}</div>
                      </div>
                    ))}
                  </div>

                  {/* ── Row 2: Composite + Pricing Decision ── */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                    {/* Composite demand score */}
                    <div style={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '14px', padding: '24px' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '16px' }}>Composite Demand Score</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '14px' }}>
                        <div style={{ fontSize: '3rem', fontWeight: '900', color: aiPricing.composite_score >= 65 ? '#f87171' : aiPricing.composite_score >= 35 ? '#fbbf24' : '#34d399', lineHeight: 1 }}>{aiPricing.composite_score}%</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ width: '100%', backgroundColor: '#1e293b', height: '10px', borderRadius: '10px', overflow: 'hidden', marginBottom: '6px' }}>
                            <div style={{ width: `${aiPricing.composite_score}%`, background: aiPricing.composite_score >= 65 ? 'linear-gradient(90deg,#f87171,#ef4444)' : aiPricing.composite_score >= 35 ? 'linear-gradient(90deg,#fbbf24,#f59e0b)' : 'linear-gradient(90deg,#34d399,#10b981)', height: '100%', borderRadius: '10px', transition: 'width 1s ease' }}></div>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#475569' }}>50% LSTM + 35% occupancy + 15% advance bookings</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {[['Low', '0–35%', '#34d399'], ['Medium', '35–65%', '#fbbf24'], ['High', '65–100%', '#f87171']].map(([lbl, rng, col]) => (
                          <div key={lbl} style={{ flex: 1, textAlign: 'center', padding: '6px', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                            <div style={{ fontSize: '0.7rem', color: col, fontWeight: '700' }}>{lbl}</div>
                            <div style={{ fontSize: '0.65rem', color: '#475569' }}>{rng}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Pricing Decision */}
                    <div style={{ backgroundColor: '#0f172a', border: `2px solid ${parseFloat(aiPricing.multiplier) > 1 ? '#f8717130' : parseFloat(aiPricing.multiplier) < 1 ? '#34d39930' : '#fbbf2430'}`, borderRadius: '14px', padding: '24px' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '16px' }}>Pricing Decision</div>
                      <div style={{ fontSize: '3.5rem', fontWeight: '900', color: parseFloat(aiPricing.multiplier) > 1 ? '#f87171' : parseFloat(aiPricing.multiplier) < 1 ? '#34d399' : '#fbbf24', lineHeight: 1, marginBottom: '8px' }}>×{aiPricing.multiplier}</div>
                      <div style={{ fontSize: '1rem', color: '#94a3b8', fontWeight: '700', marginBottom: '12px' }}>{aiPricing.action}</div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', backgroundColor: '#1e293b', borderRadius: '20px' }}>
                        <span style={{ color: aiPricing.demand_trend === 'Rising' ? '#34d399' : aiPricing.demand_trend === 'Falling' ? '#f87171' : '#fbbf24', fontWeight: '700' }}>
                          {aiPricing.demand_trend === 'Rising' ? '▲' : aiPricing.demand_trend === 'Falling' ? '▼' : '→'}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: '600' }}>
                          {aiPricing.demand_trend} demand trend
                          {aiPricing.trend_pct !== 0 && ` · ${aiPricing.trend_pct > 0 ? '+' : ''}${aiPricing.trend_pct}% vs last week`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ── Repricing run log (full width) ── */}
                  <div style={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '14px', padding: '24px' }}>
                      <h4 style={{ margin: '0 0 16px 0', fontSize: '0.85rem', fontWeight: '800', color: 'white' }}>📋 Repricing Run Log</h4>
                      {aiRepricingLog.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '30px 0', color: '#475569', fontSize: '0.85rem' }}>
                          No runs yet this session.<br/>
                          <span style={{ fontSize: '0.75rem' }}>Logs are kept for the current session only.</span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
                          {aiRepricingLog.map((log, i) => (
                            <div key={i} style={{ padding: '10px 14px', backgroundColor: '#1e293b', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: '700' }}>×{log.multiplier} — {log.action}</div>
                                <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '2px' }}>{log.time} · by {log.triggeredBy}</div>
                              </div>
                              <span style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: '20px', fontWeight: '700', backgroundColor: log.trend === 'Rising' ? '#064e3b' : log.trend === 'Falling' ? '#450a0a' : '#1c1917', color: log.trend === 'Rising' ? '#34d399' : log.trend === 'Falling' ? '#f87171' : '#fbbf24' }}>
                                {log.trend}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '80px 0', backgroundColor: '#0f172a', borderRadius: '16px', border: '1px solid #1e293b' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🤖</div>
                  <h3 style={{ color: 'white', margin: '0 0 8px 0' }}>Ready to Analyse</h3>
                  <p style={{ color: '#64748b', margin: '0 0 24px 0', fontSize: '0.9rem' }}>Click "Run Repricing Now" to run the LSTM model and see full pricing analysis.</p>
                  <button onClick={handleTriggerRepricing} disabled={aiPricingLoading}
                    style={{ padding: '13px 32px', background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '800', fontSize: '1rem' }}>
                    {aiPricingLoading ? '⏳ Running...' : '▶ Run Repricing Now'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ADD ROOM WITH IMAGE UPLOAD & DROPDOWNS */}
          {adminTab === 'addRoom' && (
            <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: '15px', border: '1px solid var(--border)', maxWidth: '600px' }}>
              <form onSubmit={handleCreateRoom}>
                <div style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'center' }}>
                  <div style={{ width: '120px', height: '120px', backgroundColor: 'var(--tag-bg)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px dashed #cbd5e1' }}>
                    {newRoom.image ? <img src={URL.createObjectURL(newRoom.image)} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '2rem' }}>📸</span>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Upload Suite Image</label>
                    <input type="file" accept="image/*" onChange={e => setNewRoom({...newRoom, image: e.target.files[0]})} style={inputStyle} />
                  </div>
                </div>

                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Room Title</label>
                <select required style={inputStyle} value={newRoom.name} onChange={e => setNewRoom({...newRoom, name: e.target.value})}>
                  <option value="" disabled>Select Room Category</option>
                  <option value="Standard Room">Standard Room</option>
                  <option value="Superior Room">Superior Room</option>
                  <option value="Deluxe Room">Deluxe Room</option>
                  <option value="Junior Suite">Junior Suite</option>
                  <option value="Executive Suite">Executive Suite</option>
                  <option value="Presidential Suite">Presidential Suite</option>
                </select>

                <div style={{ display: 'flex', gap: '15px' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Room Number</label>
                    <input type="text" required style={inputStyle} value={newRoom.room_number} onChange={e => setNewRoom({...newRoom, room_number: e.target.value})} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Base Price (RM)</label>
                    <input type="number" required style={inputStyle} value={newRoom.price} onChange={e => setNewRoom({...newRoom, price: e.target.value})} />
                  </div>
                </div>

                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Description</label>
                <textarea required rows="3" style={{...inputStyle, fontFamily: 'inherit'}} value={newRoom.description} onChange={e => setNewRoom({...newRoom, description: e.target.value})} />

                <div style={{ display: 'flex', gap: '15px' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>View Type</label>
                    <select required style={inputStyle} value={newRoom.view_type} onChange={e => setNewRoom({...newRoom, view_type: e.target.value})}>
                      <option value="" disabled>Select a View</option>
                      <option value="Sea View">Sea View</option>
                      <option value="Skyline View">Skyline View</option>
                      <option value="Garden/Pool View">Garden/Pool View</option>
                      <option value="Landscape View">Landscape View</option>
                      <option value="Internal View">Internal View</option>
                      <option value="Inner Room">Inner Room</option>
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Bed Type</label>
                    <input type="text" required placeholder="e.g., 1 King Bed" style={inputStyle} value={newRoom.bed_type} onChange={e => setNewRoom({...newRoom, bed_type: e.target.value})} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Max Capacity</label>
                    <input type="number" required min="1" style={inputStyle} value={newRoom.capacity} onChange={e => setNewRoom({...newRoom, capacity: e.target.value})} />
                  </div>
                </div>
                
                <AmenityPicker
                  amenities={amenityList}
                  selectedIds={newRoom.amenity_ids}
                  onChange={ids => setNewRoom({...newRoom, amenity_ids: ids})}
                  isOpen={amenityPickerOpen}
                  onToggle={() => setAmenityPickerOpen(o => !o)}
                />

                <button type="submit" style={buttonStyle}>Deploy Room to Live System</button>
              </form>
            </div>
          )}

          {/* TAB 3: MANAGE & EDIT ROOMS WITH DROPDOWNS */}
          {adminTab === 'manageRooms' && (
            <div>
              {editingRoom ? (
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: '15px', border: '1px solid var(--border)', maxWidth: '600px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>Edit Room {editingRoom.room_number}</h3>
                    <button onClick={() => setEditingRoom(null)} style={{ background: 'none', border: 'none', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer' }}>Cancel</button>
                  </div>
                  
                  <form onSubmit={handleUpdateRoom}>
                    <div style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'center' }}>
                      <div style={{ width: '120px', height: '120px', backgroundColor: 'var(--tag-bg)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px dashed #cbd5e1' }}>
                        {editingRoom.newImageFile ? (
                          <img src={URL.createObjectURL(editingRoom.newImageFile)} alt="New Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : editingRoom.image ? (
                          <img src={getMediaUrl(editingRoom.image)} alt="Current" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <span style={{ fontSize: '2rem' }}>🖼️</span>
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Change Suite Image</label>
                        <input type="file" accept="image/*" onChange={e => setEditingRoom({...editingRoom, newImageFile: e.target.files[0]})} style={inputStyle} />
                      </div>
                    </div>

                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Room Title</label>
                    <select required style={inputStyle} value={editingRoom.room_type.name} onChange={e => setEditingRoom({...editingRoom, room_type: {...editingRoom.room_type, name: e.target.value}})}>
                      <option value="" disabled>Select Room Category</option>
                      <option value="Standard Room">Standard Room</option>
                      <option value="Superior Room">Superior Room</option>
                      <option value="Deluxe Room">Deluxe Room</option>
                      <option value="Junior Suite">Junior Suite</option>
                      <option value="Executive Suite">Executive Suite</option>
                      <option value="Presidential Suite">Presidential Suite</option>
                    </select>
                    
                    <div style={{ display: 'flex', gap: '15px' }}>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>View Type</label>
                        <select required style={inputStyle} value={editingRoom.room_type.view_type || ''} onChange={e => setEditingRoom({...editingRoom, room_type: {...editingRoom.room_type, view_type: e.target.value}})}>
                          <option value="" disabled>Select a View</option>
                          <option value="Sea View">Sea View</option>
                          <option value="Skyline View">Skyline View</option>
                          <option value="Garden/Pool View">Garden/Pool View</option>
                          <option value="Landscape View">Landscape View</option>
                          <option value="Internal View">Internal View</option>
                          <option value="Inner Room">Inner Room</option>
                        </select>
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Base Price (RM)</label>
                        <input type="number" required style={inputStyle} value={editingRoom.current_price} onChange={e => setEditingRoom({...editingRoom, current_price: e.target.value})} />
                      </div>
                    </div>

                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Description</label>
                    <textarea required rows="3" style={{...inputStyle, fontFamily: 'inherit'}} value={editingRoom.room_type.description || ''} onChange={e => setEditingRoom({...editingRoom, room_type: {...editingRoom.room_type, description: e.target.value}})} />

                    <div style={{ display: 'flex', gap: '15px' }}>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Bed Type</label>
                        <input type="text" required style={inputStyle} value={editingRoom.room_type.bed_type || ''} onChange={e => setEditingRoom({...editingRoom, room_type: {...editingRoom.room_type, bed_type: e.target.value}})} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Max Capacity</label>
                        <input type="number" required min="1" style={inputStyle} value={editingRoom.room_type.capacity || 1} onChange={e => setEditingRoom({...editingRoom, room_type: {...editingRoom.room_type, capacity: e.target.value}})} />
                      </div>
                    </div>

                    <AmenityPicker
                      amenities={amenityList}
                      selectedIds={editingRoom.amenity_ids || (editingRoom.room_type?.amenities?.map(a => a.id) || [])}
                      onChange={ids => setEditingRoom({...editingRoom, amenity_ids: ids})}
                      isOpen={editAmenityPickerOpen}
                      onToggle={() => setEditAmenityPickerOpen(o => !o)}
                    />

                    <button type="submit" style={{...buttonStyle, backgroundColor: '#10b981'}}>Save Changes</button>
                  </form>
                </div>
              ) : (
                <div>
                  {/* Status Filter */}
                  <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                    {['all', 'available', 'booked', 'maintenance'].map(s => (
                      <button key={s} onClick={() => { setRoomStatusFilter(s); setRoomCurrentPage(1); fetchAllRoomsAdmin(user.token, s); }} style={{ padding: '8px 16px', borderRadius: '20px', border: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.8rem', backgroundColor: roomStatusFilter === s ? '#0f172a' : '#e2e8f0', color: roomStatusFilter === s ? 'white' : '#475569' }}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>
                    ))}
                  </div>
                <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '15px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead style={{ backgroundColor: 'var(--tag-bg)', borderBottom: '2px solid var(--border)' }}>
                      <tr>
                        <th style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Room #</th>
                        <th style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Title</th>
                        <th style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Status</th>
                        <th style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Price</th>
                        <th style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const allRooms = allRoomsAdmin.length > 0 ? allRoomsAdmin : rooms;
                        const totalPages = Math.ceil(allRooms.length / ROOMS_PER_PAGE);
                        const paginated = allRooms.slice((roomCurrentPage - 1) * ROOMS_PER_PAGE, roomCurrentPage * ROOMS_PER_PAGE);
                        return (
                          <>
                            {paginated.map(room => (
                              <tr key={room.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '15px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{room.room_number}</td>
                                <td style={{ padding: '15px', color: 'var(--text-secondary)' }}>{room.room_type?.name || room.room_type}</td>
                                <td style={{ padding: '15px' }}>
                                  {changingStatusRoomId === room.id ? (
                                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                      {['available', 'booked', 'maintenance'].map(s => (
                                        <button key={s} onClick={() => handleChangeRoomStatus(room.id, s)} style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: 'bold', border: '2px solid', cursor: 'pointer', backgroundColor: s === 'available' ? '#dcfce7' : s === 'booked' ? '#dbeafe' : '#fee2e2', color: s === 'available' ? '#166534' : s === 'booked' ? '#1d4ed8' : '#dc2626', borderColor: s === 'available' ? '#166534' : s === 'booked' ? '#1d4ed8' : '#dc2626' }}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>
                                      ))}
                                      <button onClick={() => setChangingStatusRoomId(null)} style={{ padding: '4px 8px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: 'bold', border: 'none', cursor: 'pointer', backgroundColor: '#e2e8f0', color: '#475569' }}>✕</button>
                                    </div>
                                  ) : (
                                    <span onClick={() => setChangingStatusRoomId(room.id)} title="Click to change status" style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer', backgroundColor: room.status === 'available' ? '#dcfce7' : room.status === 'booked' ? '#dbeafe' : '#fee2e2', color: room.status === 'available' ? '#166534' : room.status === 'booked' ? '#1d4ed8' : '#dc2626', userSelect: 'none' }}>{room.status} ✎</span>
                                  )}
                                </td>
                                <td style={{ padding: '15px', fontWeight: 'bold', color: '#2563eb' }}>RM {room.current_price}</td>
                                <td style={{ padding: '15px', textAlign: 'right' }}>
                                  <button onClick={() => {
                                    // room_type is now always a full object from the admin API
                                    const roomData = allRoomsAdmin.find(r => r.id === room.id) || room;
                                    const rt = (roomData.room_type && typeof roomData.room_type === 'object')
                                      ? roomData.room_type
                                      : { name: roomData.room_type || '', view_type: '', description: '', bed_type: '', capacity: 1, amenities: [] };
                                    setEditingRoom({
                                      ...roomData,
                                      room_type: rt,
                                      amenity_ids: (rt.amenities || []).map(a => a.id),
                                    });
                                  }} style={{ padding: '8px 12px', backgroundColor: '#0f172a', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', marginRight: '8px', fontSize: '0.8rem' }}>Edit</button>
                                  <button onClick={() => handleDeleteRoom(room.id, room.room_number)} style={{ padding: '8px 12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.8rem' }}>Delete</button>
                                </td>
                              </tr>
                            ))}
                            {totalPages > 1 && (
                              <tr>
                                <td colSpan={5} style={{ padding: '15px' }}>
                                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' }}>
                                    <button onClick={() => setRoomCurrentPage(p => Math.max(1, p - 1))} disabled={roomCurrentPage === 1} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: roomCurrentPage === 1 ? '#f8fafc' : '#0f172a', color: roomCurrentPage === 1 ? '#94a3b8' : 'white', cursor: roomCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>← Prev</button>
                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                                      <button key={p} onClick={() => setRoomCurrentPage(p)} style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: roomCurrentPage === p ? '#2563eb' : 'transparent', color: roomCurrentPage === p ? 'white' : 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>{p}</button>
                                    ))}
                                    <button onClick={() => setRoomCurrentPage(p => Math.min(totalPages, p + 1))} disabled={roomCurrentPage === totalPages} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: roomCurrentPage === totalPages ? '#f8fafc' : '#0f172a', color: roomCurrentPage === totalPages ? '#94a3b8' : 'white', cursor: roomCurrentPage === totalPages ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>Next →</button>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '8px' }}>Page {roomCurrentPage} of {totalPages} · {allRooms.length} rooms</span>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STAFF MANAGEMENT */}
          {adminTab === 'addStaff' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '25px', alignItems: 'start' }}>

              {/* LEFT — Create New Staff */}
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '30px', borderRadius: '15px', border: '1px solid var(--border)' }}>
                <h3 style={{ margin: '0 0 20px 0', color: 'var(--text-primary)', fontSize: '1.1rem' }}>➕ Register New Staff</h3>
                <form onSubmit={handleCreateStaff}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Username</label>
                  <input type="text" required style={inputStyle} value={newStaff.username} onChange={e => setNewStaff({...newStaff, username: e.target.value})} />
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email</label>
                  <input type="email" required style={inputStyle} value={newStaff.email} onChange={e => setNewStaff({...newStaff, email: e.target.value})} />
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Password</label>
                  <input type="password" required style={inputStyle} value={newStaff.password} onChange={e => setNewStaff({...newStaff, password: e.target.value})} />
                  <button type="submit" style={buttonStyle}>Register Receptionist</button>
                </form>
              </div>

              {/* RIGHT — Staff List */}
              <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '15px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                <div style={{ padding: '20px 25px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.1rem' }}>👥 Current Staff ({staffList.length})</h3>
                  <button onClick={() => fetchStaffList(user.token)} style={{ padding: '6px 12px', backgroundColor: 'var(--tag-bg)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>↻ Refresh</button>
                </div>
                {staffList.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No staff accounts yet.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ backgroundColor: 'var(--tag-bg)' }}>
                      <tr>
                        <th style={{ padding: '12px 20px', color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'left', fontWeight: 'bold' }}>Staff Member</th>
                        <th style={{ padding: '12px 20px', color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'left', fontWeight: 'bold' }}>Last Login</th>
                        <th style={{ padding: '12px 20px', color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'left', fontWeight: 'bold' }}>Status</th>
                        <th style={{ padding: '12px 20px', color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'right', fontWeight: 'bold' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staffList.map(s => (
                        <tr key={s.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '14px 20px' }}>
                            <strong style={{ display: 'block', color: 'var(--text-primary)', fontSize: '0.9rem' }}>{s.username}</strong>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{s.email}</span>
                            <span style={{ display: 'block', color: '#94a3b8', fontSize: '0.75rem' }}>Joined {s.date_joined}</span>
                          </td>
                          <td style={{ padding: '14px 20px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{s.last_login}</td>
                          <td style={{ padding: '14px 20px' }}>
                            <span style={{ padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold', backgroundColor: s.is_active ? '#dcfce7' : '#fee2e2', color: s.is_active ? '#166534' : '#dc2626' }}>
                              {s.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                            <button onClick={() => setEditingStaff({ ...s, new_password: '' })} style={{ padding: '6px 12px', backgroundColor: '#0f172a', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.78rem', marginRight: '6px' }}>Edit</button>
                            <button onClick={() => handleToggleStaffActive(s)} style={{ padding: '6px 12px', backgroundColor: s.is_active ? '#fef9c3' : '#dcfce7', color: s.is_active ? '#854d0e' : '#166534', border: `1px solid ${s.is_active ? '#fde68a' : '#bbf7d0'}`, borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.78rem', marginRight: '6px' }}>
                              {s.is_active ? 'Suspend' : 'Restore'}
                            </button>
                            <button onClick={() => setStaffToDelete(s)} style={{ padding: '6px 12px', backgroundColor: '#fee2e2', color: '#ef4444', border: '1px solid #fecaca', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.78rem' }}>Delete</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* EDIT STAFF MODAL */}
          {editingStaff && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '35px', borderRadius: '15px', width: '420px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <h3 style={{ margin: '0 0 5px 0', color: 'var(--text-primary)' }}>Edit Staff — {editingStaff.username}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '20px' }}>Leave New Password blank to keep the current password.</p>
                <form onSubmit={handleEditStaff}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email</label>
                  <input type="email" required style={inputStyle} value={editingStaff.email} onChange={e => setEditingStaff({...editingStaff, email: e.target.value})} />
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>New Password</label>
                  <input type="password" style={inputStyle} placeholder="Leave blank to keep current" value={editingStaff.new_password} onChange={e => setEditingStaff({...editingStaff, new_password: e.target.value})} />
                  <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                    <button type="button" onClick={() => setEditingStaff(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                    <button type="submit" style={{ flex: 1, padding: '12px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Save Changes</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* DELETE STAFF CONFIRM MODAL */}
          {staffToDelete && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '35px', borderRadius: '15px', width: '400px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <div style={{ fontSize: '3rem', marginBottom: '10px' }}>⚠️</div>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--text-primary)' }}>Delete Staff Account?</h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: '25px' }}>This will permanently delete <strong>{staffToDelete.username}</strong>. This cannot be undone.</p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={() => setStaffToDelete(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                  <button onClick={handleDeleteStaff} style={{ flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Yes, Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* DELETE ROOM CONFIRM MODAL */}
          {roomToDelete && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '35px', borderRadius: '15px', width: '400px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <div style={{ fontSize: '3rem', marginBottom: '10px' }}>⚠️</div>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--text-primary)' }}>Delete Room?</h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: '25px' }}>This will permanently delete <strong>Room {roomToDelete.room_number}</strong>. This cannot be undone.</p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={() => setRoomToDelete(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                  <button onClick={confirmDeleteRoom} style={{ flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Yes, Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* DELETE REVIEW CONFIRM MODAL */}
          {reviewToDelete && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '35px', borderRadius: '15px', width: '400px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <div style={{ fontSize: '3rem', marginBottom: '10px' }}>⚠️</div>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--text-primary)' }}>Remove Review?</h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: '25px' }}>This will permanently remove the review by <strong>@{reviewToDelete.username}</strong> for Room {reviewToDelete.room_number}. This cannot be undone.</p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={() => setReviewToDelete(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                  <button onClick={confirmDeleteReview} style={{ flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Yes, Remove</button>
                </div>
              </div>
            </div>
          )}

          {/* DELETE AMENITY CONFIRM MODAL */}
          {amenityToDelete && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '35px', borderRadius: '15px', width: '400px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <div style={{ fontSize: '3rem', marginBottom: '10px' }}>⚠️</div>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--text-primary)' }}>Delete Amenity?</h3>
                <p style={{ color: 'var(--text-muted)', marginBottom: '25px' }}>This will permanently delete <strong>{amenityToDelete.name}</strong> and remove it from all rooms. This cannot be undone.</p>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={() => setAmenityToDelete(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                  <button onClick={confirmDeleteAmenity} style={{ flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Yes, Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: AMENITY MANAGEMENT */}
          {adminTab === 'amenities' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.8fr', gap: '25px', alignItems: 'start' }}>

              {/* LEFT — Create New Amenity */}
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '30px', borderRadius: '15px', border: '1px solid var(--border)' }}>
                <h3 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)', fontSize: '1.1rem' }}>➕ Add New Amenity</h3>
                <p style={{ margin: '0 0 20px 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>Amenities added here will appear in the picker when deploying or editing rooms.</p>

                <form onSubmit={handleCreateAmenity}>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Amenity Name</label>
                  <input
                    type="text" required placeholder="e.g. Free Wi-Fi"
                    style={{ width: '100%', padding: '12px', marginBottom: '15px', borderRadius: '6px', border: '1px solid var(--border)', boxSizing: 'border-box' }}
                    value={newAmenity.name}
                    onChange={e => setNewAmenity({ ...newAmenity, name: e.target.value })}
                  />

                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Emoji Icon</label>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '15px', flexWrap: 'wrap' }}>
                    {['📶','📺','❄️','🛁','☕','🍽️','🅿️','🏊','💪','🔒','🌿','🎮','👔','🧴','🪟','✨'].map(emoji => (
                      <button key={emoji} type="button"
                        onClick={() => setNewAmenity({ ...newAmenity, icon: emoji })}
                        style={{
                          width: '38px', height: '38px', borderRadius: '8px', border: `2px solid ${newAmenity.icon === emoji ? '#2563eb' : '#e2e8f0'}`,
                          backgroundColor: newAmenity.icon === emoji ? '#eff6ff' : 'white',
                          fontSize: '1.2rem', cursor: 'pointer', transition: 'all 0.15s',
                        }}
                        title={emoji}
                      >{emoji}</button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', backgroundColor: 'var(--tag-bg)', borderRadius: '8px', marginBottom: '20px', border: '1px solid var(--border)' }}>
                    <span style={{ fontSize: '1.5rem' }}>{newAmenity.icon}</span>
                    <div>
                      <div style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.9rem' }}>{newAmenity.name || 'Preview'}</div>
                      <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>How it will appear on room cards</div>
                    </div>
                  </div>

                  <button type="submit" disabled={amenityLoading} style={{ width: '100%', padding: '12px', backgroundColor: amenityLoading ? '#94a3b8' : '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: amenityLoading ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
                    {amenityLoading ? 'Adding...' : 'Add Amenity'}
                  </button>
                </form>
              </div>

              {/* RIGHT — Current Amenities List */}
              <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '15px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                <div style={{ padding: '20px 25px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.1rem' }}>✨ All Amenities ({amenityList.length})</h3>
                  <button onClick={() => fetchAmenities(user.token)} style={{ padding: '6px 12px', backgroundColor: 'var(--tag-bg)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>↻ Refresh</button>
                </div>
                {amenityList.length === 0 ? (
                  <div style={{ padding: '50px', textAlign: 'center', color: '#94a3b8' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '10px' }}>✨</div>
                    <div style={{ fontWeight: '600', marginBottom: '6px' }}>No amenities yet</div>
                    <div style={{ fontSize: '0.85rem' }}>Add your first amenity using the form on the left.</div>
                  </div>
                ) : (
                  <div style={{ padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
                    {amenityList.map(a => (
                      <div key={a.id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '12px 14px', borderRadius: '10px',
                        backgroundColor: 'var(--tag-bg)', border: '1px solid var(--border)',
                        transition: 'border-color 0.15s',
                      }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = '#cbd5e1'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = '#e2e8f0'}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '1.2rem' }}>{a.icon}</span>
                          <span style={{ fontWeight: '600', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{a.name}</span>
                        </div>
                        <button
                          onClick={() => handleDeleteAmenity(a.id, a.name)}
                          title="Delete amenity"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#cbd5e1', fontSize: '1rem', lineHeight: 1, padding: '0 0 0 6px', transition: 'color 0.15s' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                          onMouseLeave={e => e.currentTarget.style.color = '#cbd5e1'}
                        >✕</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: REVIEW MODERATION */}
          {adminTab === 'reviews' && (
            <div>
              {adminReviews.length === 0 ? (
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: '15px', textAlign: 'center', color: 'var(--text-muted)' }}></div>
              ) : (() => {
                const REVIEWS_PER_PAGE = 5;
                const totalReviewPages = Math.ceil(adminReviews.length / REVIEWS_PER_PAGE);
                const paginatedReviews = adminReviews.slice((reviewCurrentPage - 1) * REVIEWS_PER_PAGE, reviewCurrentPage * REVIEWS_PER_PAGE);
                return (
                  <>
                    <div style={{ display: 'grid', gap: '15px', marginBottom: '20px' }}>
                      {paginatedReviews.map(rev => (
                        <div key={rev.id} style={{ backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                              <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>@{rev.username}</span>
                              <span style={{ backgroundColor: '#fef9c3', color: '#854d0e', padding: '2px 8px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold' }}>{'⭐'.repeat(rev.rating)} {rev.rating}/5</span>
                              <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Room {rev.room_number} — {rev.room_type}</span>
                            </div>
                            <p style={{ margin: '0 0 5px 0', color: 'var(--text-secondary)', fontStyle: 'italic' }}>"{rev.comment}"</p>
                            <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{rev.created_at}</span>
                          </div>
                          <button onClick={() => handleDeleteReview(rev.id, rev.username, rev.room_number)} style={{ padding: '8px 15px', backgroundColor: '#fee2e2', color: '#ef4444', border: '1px solid #fecaca', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.85rem' }}>Remove</button>
                        </div>
                      ))}
                    </div>
                    {totalReviewPages > 1 && (
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center', padding: '10px 0' }}>
                        <button onClick={() => setReviewCurrentPage(p => Math.max(1, p - 1))} disabled={reviewCurrentPage === 1} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: reviewCurrentPage === 1 ? '#f8fafc' : '#0f172a', color: reviewCurrentPage === 1 ? '#94a3b8' : 'white', cursor: reviewCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>← Prev</button>
                        {Array.from({ length: totalReviewPages }, (_, i) => i + 1).map(p => (
                          <button key={p} onClick={() => setReviewCurrentPage(p)} style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: reviewCurrentPage === p ? '#2563eb' : 'transparent', color: reviewCurrentPage === p ? 'white' : 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>{p}</button>
                        ))}
                        <button onClick={() => setReviewCurrentPage(p => Math.min(totalReviewPages, p + 1))} disabled={reviewCurrentPage === totalReviewPages} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: reviewCurrentPage === totalReviewPages ? '#f8fafc' : '#0f172a', color: reviewCurrentPage === totalReviewPages ? '#94a3b8' : 'white', cursor: reviewCurrentPage === totalReviewPages ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>Next →</button>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '8px' }}>Page {reviewCurrentPage} of {totalReviewPages} · {adminReviews.length} reviews</span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB 7: USER FEEDBACK */}
          {adminTab === 'feedback' && (
            <div>
              <div style={{ display: 'flex', gap: '16px', marginBottom: '28px', flexWrap: 'wrap' }}>
                {[
                  { label: 'Total Feedback', value: adminFeedbacks.length, icon: '💬', color: '#eff6ff', border: '#bfdbfe' },
                  { label: 'Avg Rating', value: adminFeedbacks.length ? (adminFeedbacks.reduce((s, f) => s + f.rating, 0) / adminFeedbacks.length).toFixed(1) + ' ⭐' : '—', icon: '📊', color: '#f0fdf4', border: '#bbf7d0' },
                  { label: 'This Week', value: adminFeedbacks.filter(f => new Date(f.created_at) > new Date(Date.now() - 7*24*60*60*1000)).length, icon: '📅', color: '#fefce8', border: '#fde68a' },
                ].map(({ label, value, icon, color, border }) => (
                  <div key={label} style={{ flex: '1 1 150px', backgroundColor: color, borderRadius: '12px', padding: '20px', border: `1px solid ${border}`, textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>{icon}</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--text-primary)' }}>{value}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>{label}</div>
                  </div>
                ))}
              </div>
              {adminFeedbacks.length === 0 ? (
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: '15px', textAlign: 'center', color: 'var(--text-muted)' }}>No feedback submitted yet.</div>
              ) : (
                <div style={{ display: 'grid', gap: '12px' }}>
                  {adminFeedbacks.map(f => (
                    <div key={f.id} style={{ backgroundColor: 'var(--card-bg)', borderRadius: '12px', padding: '20px', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: '800', color: 'var(--text-primary)' }}>{f.name}</span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{f.email}</span>
                          <span style={{ backgroundColor: '#eff6ff', color: '#2563eb', padding: '2px 8px', borderRadius: '10px', fontSize: '0.72rem', fontWeight: '700', textTransform: 'capitalize' }}>{f.category}</span>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ color: '#f59e0b', fontSize: '0.95rem' }}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{new Date(f.created_at).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: '1.5', fontStyle: 'italic' }}>"{f.message}"</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'Inter', 'Plus Jakarta Sans', sans-serif", backgroundColor: 'var(--bg)', minHeight: '100vh', transition: 'background 0.3s' }}>
      <DarkModeStyles dark={darkMode} />
      <Toast toast={toast} />
      
      <div style={{ backgroundColor: '#1e293b', color: '#94a3b8', padding: '10px 10%', fontSize: '0.85rem', display: 'flex', gap: '30px', alignItems: 'center' }}>
        <span>📡 <strong style={{color: '#fff'}}>Live Status:</strong> {stats.occupancy_rate}% Occupancy</span>
        {stats.is_high_demand && <span style={{ backgroundColor: '#ef4444', color: 'white', padding: '2px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold', animation: 'fadeInUp 0.4s ease' }}>🔥 HIGH DEMAND</span>}
        <span style={{ marginLeft: 'auto', color: '#4ade80' }}>● System Online</span>
      </div>

      <nav style={{ display: 'flex', justifyContent: 'space-between', padding: '1.5rem 10%', backgroundColor: 'var(--nav-bg)', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100, transition: 'background 0.3s' }}>
        <div style={{ fontWeight: '800', fontSize: '1.4rem', color: '#2563eb', cursor: 'pointer' }} onClick={() => setView('home')}>SMARTSTAY<span style={{color: 'var(--text-primary)'}}>.AI</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '25px' }}>
          {user ? (
            <>
              <button onClick={() => setView('home')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: view === 'home' ? '800' : '600', color: view === 'home' ? '#2563eb' : '#475569' }}>Home</button>
              
              <button onClick={() => { setView('bookings'); fetchMyBookings(user.token); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: view === 'bookings' ? '800' : '600', color: view === 'bookings' ? '#2563eb' : '#475569' }}>My Bookings</button>
              
              {user.is_staff && (
                <button onClick={() => { setView('staff'); fetchAllBookings(); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: view === 'staff' ? '800' : '600', color: view === 'staff' ? '#10b981' : '#475569' }}>Reception Desk</button>
              )}

              <button onClick={() => { setView('profile'); fetchProfile(user.token); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: view === 'profile' ? '800' : '600', color: view === 'profile' ? '#2563eb' : '#475569' }}>My Profile</button>

              <button onClick={() => setView('feedback')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: view === 'feedback' ? '800' : '600', color: view === 'feedback' ? '#2563eb' : '#475569' }}>Feedback</button>

              <span style={{ fontSize: '0.9rem', borderLeft: '1px solid #e2e8f0', paddingLeft: '15px' }}>Hi, <strong>{user.username}</strong></span>
              <button onClick={logout} style={{ color: '#ef4444', border: 'none', background: 'none', cursor: 'pointer', fontWeight: '700' }}>Logout</button>
            </>
          ) : (
            <>
              <button onClick={() => setView('login')} style={{ backgroundColor: '#2563eb', color: 'white', padding: '10px 20px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: '600'}} >Login</button>
              <button onClick={() => setView('register')} style={{ backgroundColor: '#0f172a', color: 'white', padding: '10px 20px', borderRadius: '8px', border: '2px solid #2563eb', cursor: 'pointer', fontWeight: '600'}}>Get Started</button>
            </>
          )}
          <button onClick={() => setDarkMode(d => !d)} className="dark-toggle" title="Toggle Dark Mode" style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 12px', cursor: 'pointer', fontSize: '1rem', color: 'var(--text-primary)' }}>{darkMode ? '☀️' : '🌙'}</button>
        </div>
      </nav>

      <main style={{ padding: '0 0 50px 0' }}>
        {view === 'home' && (
          <>
            <header style={{ padding: '80px 10%', textAlign: 'center', background: '#0F172A', animation: 'fadeInUp 0.6s ease' }}>
              <div style={{ display: 'inline-block', backgroundColor: '#2563eb', color: 'white', padding: '4px 14px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: 'bold', marginBottom: '16px', letterSpacing: '1px', textTransform: 'uppercase' }}> AI-Powered Hotel Platform</div>
              <h1 style={{ fontSize: '3.5rem', fontWeight: '800', color: 'white', marginBottom: '20px', lineHeight: '1.2' }}>
                The Future of Stay <br/>
                <span style={{color: '#2563eb'}}>{typewriterText}<span style={{animation: 'blink 1s infinite', opacity: 1}}>|</span></span>
              </h1>
              <p style={{ color: 'white', fontSize: '1.1rem', maxWidth: '520px', margin: '0 auto' }}>Your personalized AI assistant for seamless hotel bookings.</p>
            </header>

            <div style={{ maxWidth: '1000px', margin: '-40px auto 40px', backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '15px', boxShadow: '0 20px 40px -15px rgba(240, 22, 22, 0.1)', position: 'relative', zIndex: 10, border: '1px solid var(--border)' }}>
              <form onSubmit={handleSearch} style={{ display: 'flex', gap: '13px', alignItems: 'flex-end', flexWrap: 'nowrap' }}>
                <div style={{ flex: 2 }}><label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '8px' }}>Check-in</label><input type="date" required min={today} value={searchForm.checkIn} onChange={e => setSearchForm({...searchForm, checkIn: e.target.value})} style={inputStyle} /></div>
                <div style={{ flex: 2 }}><label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '8px' }}>Check-out</label><input type="date" required min={searchForm.checkIn || today} value={searchForm.checkOut} onChange={e => setSearchForm({...searchForm, checkOut: e.target.value})} style={inputStyle} /></div>
                <div style={{ flex: 1 }}><label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '8px' }}>Guests</label><input type="number" min="1" max="10" value={searchForm.guests} onChange={e => setSearchForm({...searchForm, guests: parseInt(e.target.value)})} style={inputStyle} /></div>
                <button type="submit" style={{ padding: '14px 30px', backgroundColor: '#2563eb', color: 'white', marginBottom: '14px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '800', height: '48px' }}>Search</button>
              </form>
            </div>

            {user && recommendedRooms.length > 0 && (
              <div style={{ maxWidth: '1000px', margin: '0 auto 50px', padding: '0 20px' }}>
                <h2 style={{ fontSize: '1.8rem', fontWeight: '800', color: 'var(--text-primary)' }}>✨ Recommended for You</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '25px' }}>
                  {recommendedRooms.map(room => (
                    <div key={`rec-${room.id}`} style={{ backgroundColor: 'var(--card-bg)', borderRadius: '15px', overflow: 'hidden', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)', border: '2px solid #fbbf24', contentVisibility: 'auto', containIntrinsicSize: '360px' }}>
                      <div style={{ height: '200px', backgroundColor: '#fef3c7', overflow: 'hidden' }}>
                        {room.image ? <img src={getMediaUrl(room.image)} alt="Room" loading="lazy" decoding="async" style={{width: '100%', height: '100%', objectFit: 'cover'}}/> : <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center'}}>No Image</div>}
                      </div>
                      <div style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <h3 style={{ margin: 0 }}>{room.room_type.name}</h3>
                          <span style={{ fontWeight: '800', color: '#2563eb' }}>RM {room.current_price}</span>
                        </div>
                        <button onClick={() => handleViewRoom(room)} style={{...buttonStyle, marginTop: '15px'}}>View Details</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div id="rooms" style={{ padding: '0 10% 40px', backgroundColor: 'var(--bg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
                <h2 style={{ fontSize: '2rem', fontWeight: '800', margin: 0, color: 'var(--text-primary)' }}>Available Suites</h2>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <select value={roomFilter.type} onChange={e => { setRoomFilter({...roomFilter, type: e.target.value}); setHomeCurrentPage(1); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border)', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', backgroundColor: 'var(--card-bg)', color: 'var(--text-primary)' }}>
                    <option value="all">All Types</option>
                    {[...new Set(rooms.map(r => r.room_type.name))].map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  <select value={roomFilter.maxPrice} onChange={e => { setRoomFilter({...roomFilter, maxPrice: e.target.value}); setHomeCurrentPage(1); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border)', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', backgroundColor: 'var(--card-bg)', color: 'var(--text-primary)' }}>
                    <option value="">Any Price</option>
                    <option value="200">Under RM 200</option>
                    <option value="400">Under RM 400</option>
                    <option value="600">Under RM 600</option>
                    <option value="1000">Under RM 1,000</option>
                  </select>
                  <select value={roomFilter.amenity} onChange={e => { setRoomFilter({...roomFilter, amenity: e.target.value}); setHomeCurrentPage(1); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border)', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', backgroundColor: 'var(--card-bg)', color: 'var(--text-primary)' }}>
                    <option value="">Any Amenity</option>
                    {[...new Map(rooms.flatMap(r => r.room_type.amenities || []).map(a => [a.name, a])).values()].map(a => (
                      <option key={a.name} value={a.name}>{a.icon} {a.name}</option>
                    ))}
                  </select>
                  <select value={roomFilter.sortBy} onChange={e => { setRoomFilter({...roomFilter, sortBy: e.target.value}); setHomeCurrentPage(1); }} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid var(--border)', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', backgroundColor: 'var(--card-bg)', color: 'var(--text-primary)' }}>
                    <option value="default">Sort: Default</option>
                    <option value="price_asc">Price: Low → High</option>
                    <option value="price_desc">Price: High → Low</option>
                    <option value="capacity">By Capacity</option>
                    <option value="rating">By Rating ⭐</option>
                  </select>
                  {(roomFilter.type !== 'all' || roomFilter.maxPrice || roomFilter.amenity || roomFilter.sortBy !== 'default') && (
                    <button onClick={() => setRoomFilter({ type: 'all', maxPrice: '', amenity: '', sortBy: 'default' })} style={{ padding: '9px 14px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>✕ Clear</button>
                  )}
                </div>
              </div>
              {loading ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '30px' }}>
                  {[1,2,3].map(i => <SkeletonCard key={i} />)}
                </div>
              ) : (() => {
                const filtered = rooms
                  .filter(r => roomFilter.type === 'all' || r.room_type.name === roomFilter.type)
                  .filter(r => !roomFilter.maxPrice || parseFloat(r.current_price) < parseFloat(roomFilter.maxPrice))
                  .filter(r => !roomFilter.amenity || (r.room_type.amenities || []).some(a => a.name === roomFilter.amenity))
                  .sort((a, b) => {
                    if (roomFilter.sortBy === 'price_asc')  return parseFloat(a.current_price) - parseFloat(b.current_price);
                    if (roomFilter.sortBy === 'price_desc') return parseFloat(b.current_price) - parseFloat(a.current_price);
                    if (roomFilter.sortBy === 'capacity')   return (b.room_type.capacity || 0) - (a.room_type.capacity || 0);
                    if (roomFilter.sortBy === 'rating')     return (b.avg_rating || 0) - (a.avg_rating || 0);
                    return 0;
                  });
                return filtered.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '10px' }}>🔍</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: '600' }}>No rooms match your filters.</div>
                    <button onClick={() => setRoomFilter({ type: 'all', maxPrice: '', sortBy: 'default' })} style={{ marginTop: '15px', padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Clear Filters</button>
                  </div>
                ) : (() => {
                  const totalHomePages = Math.ceil(filtered.length / ROOMS_PER_PAGE);
                  const paginatedRooms = filtered.slice((homeCurrentPage - 1) * ROOMS_PER_PAGE, homeCurrentPage * ROOMS_PER_PAGE);
                  return (
                  <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '30px' }}>
                    {paginatedRooms.map((room) => (
                      <div key={room.id} className="room-card" style={{ backgroundColor: 'var(--card-bg)', borderRadius: '20px', border: '1px solid var(--border)', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden', contentVisibility: 'auto', containIntrinsicSize: '460px' }}>
                        <div style={{ height: '210px', backgroundColor: 'var(--tag-bg)', overflow: 'hidden', position: 'relative' }}>
                          {room.image ? <img src={getMediaUrl(room.image)} alt="Room" loading="lazy" decoding="async" style={{width: '100%', height: '100%', objectFit: 'cover'}}/> : <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', fontSize: '3rem'}}>🏨</div>}
                          <div style={{ position: 'absolute', top: '12px', right: '12px', backgroundColor: 'rgba(15,23,42,0.85)', color: 'white', padding: '4px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: 'bold' }}>
                            👥 Up to {room.room_type.capacity} guests
                          </div>
                          {stats.is_high_demand && (
                            <div style={{ position: 'absolute', top: '12px', left: '12px', backgroundColor: '#ef4444', color: 'white', padding: '3px 9px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: 'bold' }}>
                              🔥 High Demand
                            </div>
                          )}
                        </div>
                        <div style={{ padding: '25px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                            <h3 style={{ color: 'var(--text-primary)', margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>{room.room_type.name}</h3>
                            <span style={{ backgroundColor: '#eff6ff', color: '#2563eb', padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold' }}>{room.room_type.view_type || 'City View'}</span>
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '8px' }}>🛏️ {room.room_type.bed_type || 'Standard Bed'}</div>
                            {room.avg_rating > 0 && (
                              <div style={{ marginBottom: '12px' }}>
                                <StarRating rating={room.avg_rating} count={room.review_count} size="sm" />
                              </div>
                            )}
                          {room.room_type.amenities && room.room_type.amenities.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '15px' }}>
                              {room.room_type.amenities.slice(0, 4).map((a, i) => (
                                <span key={i} style={{ backgroundColor: 'var(--tag-bg)', color: 'var(--text-secondary)', padding: '3px 9px', borderRadius: '20px', fontSize: '0.75rem' }}>{a.icon} {a.name}</span>
                              ))}
                              {room.room_type.amenities.length > 4 && <span style={{ backgroundColor: 'var(--tag-bg)', color: '#94a3b8', padding: '3px 9px', borderRadius: '20px', fontSize: '0.75rem' }}>+{room.room_type.amenities.length - 4} more</span>}
                            </div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '15px' }}>
                            <div>
                              <div style={{ fontSize: '1.6rem', fontWeight: '900', color: 'var(--text-primary)' }}>RM {room.current_price}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>per night · AI-priced 🤖</div>
                            </div>
                             <button onClick={() => handleViewRoom(room)} style={{ backgroundColor: '#0f172a', color: 'white', padding: '10px 22px', borderRadius: '8px', border: 'none', fontWeight: '700', cursor: 'pointer', fontSize: '0.9rem' }}>View Suite</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {totalHomePages > 1 && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center', marginTop: '40px', flexWrap: 'wrap' }}>
                      <button onClick={() => { setHomeCurrentPage(p => Math.max(1, p - 1)); window.scrollTo({top: 0, behavior: 'smooth'}); }} disabled={homeCurrentPage === 1} style={{ padding: '10px 20px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: homeCurrentPage === 1 ? 'var(--tag-bg)' : '#0f172a', color: homeCurrentPage === 1 ? 'var(--text-muted)' : 'white', cursor: homeCurrentPage === 1 ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>← Prev</button>
                      {Array.from({ length: totalHomePages }, (_, i) => i + 1).map(p => (
                        <button key={p} onClick={() => { setHomeCurrentPage(p); window.scrollTo({top: 0, behavior: 'smooth'}); }} style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: homeCurrentPage === p ? '#2563eb' : 'transparent', color: homeCurrentPage === p ? 'white' : 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>{p}</button>
                      ))}
                      <button onClick={() => { setHomeCurrentPage(p => Math.min(totalHomePages, p + 1)); window.scrollTo({top: 0, behavior: 'smooth'}); }} disabled={homeCurrentPage === totalHomePages} style={{ padding: '10px 20px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: homeCurrentPage === totalHomePages ? 'var(--tag-bg)' : '#0f172a', color: homeCurrentPage === totalHomePages ? 'var(--text-muted)' : 'white', cursor: homeCurrentPage === totalHomePages ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}>Next →</button>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginLeft: '8px' }}>Showing {(homeCurrentPage - 1) * ROOMS_PER_PAGE + 1}–{Math.min(homeCurrentPage * ROOMS_PER_PAGE, filtered.length)} of {filtered.length} suites</span>
                    </div>
                  )}
                  </>
                  );
                })()}
              )()}
            </div>
          </>
        )}

        {/* ... MY BOOKINGS DASHBOARD ... */}
        {view === 'profile' && (
          <div style={{ padding: '40px 10%', maxWidth: '700px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '30px', color: 'var(--text-primary)' }}>My Profile</h2>
            {profile && (
              <div style={{ display: 'grid', gap: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px' }}>
                  <div style={{ backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem' }}>👤</div>
                    <div style={{ fontWeight: '800', fontSize: '1.1rem', color: 'var(--text-primary)' }}>{profile.username}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Username</div>
                  </div>
                  <div style={{ backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem' }}>📅</div>
                    <div style={{ fontWeight: '800', fontSize: '1.1rem', color: 'var(--text-primary)' }}>{profile.total_bookings}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Total Stays</div>
                  </div>
                  <div style={{ backgroundColor: 'var(--card-bg)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)', textAlign: 'center' }}>
                    <div style={{ fontSize: '2rem' }}>🏨</div>
                    <div style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-primary)' }}>Since {profile.date_joined}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Member</div>
                  </div>
                </div>
                <div style={{ backgroundColor: 'var(--card-bg)', padding: '30px', borderRadius: '15px', border: '1px solid var(--border)' }}>
                  <h3 style={{ margin: '0 0 20px 0', color: 'var(--text-primary)' }}>Update Account</h3>
                  <form onSubmit={handleSaveProfile}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email Address</label>
                    <input type="email" style={inputStyle} value={profileForm.email} onChange={e => setProfileForm({...profileForm, email: e.target.value})} />
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px', marginTop: '5px' }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '15px' }}>Leave password fields blank to keep your current password.</p>
                      <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Current Password</label>
                      <input type="password" style={inputStyle} placeholder="Enter current password to change it" value={profileForm.current_password} onChange={e => setProfileForm({...profileForm, current_password: e.target.value})} />
                      <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>New Password</label>
                      <input type="password" style={inputStyle} placeholder="New password" value={profileForm.new_password} onChange={e => setProfileForm({...profileForm, new_password: e.target.value})} />
                    </div>
                    <button type="submit" style={buttonStyle}>Save Changes</button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'bookings' && (
          <div style={{ padding: '40px 10%' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '10px', color: 'var(--text-primary)' }}>My Bookings</h2>
            {myBookings.length === 0 ? (
               <div style={{ backgroundColor: 'var(--card-bg)', padding: '50px', textAlign: 'center', borderRadius: '15px', border: '1px solid var(--border)' }}>
                 <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>No bookings yet.</p>
                 <button onClick={() => setView('home')} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Explore Rooms</button>
               </div>
            ) : (
              <div style={{ display: 'grid', gap: '20px' }}>
                {myBookings.map((booking) => (
                  <div key={booking.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--card-bg)', padding: '25px', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '5px' }}>
                        <h3 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--text-primary)' }}>{booking.room_type}</h3>
                        <span style={{ fontSize: '0.75rem', fontWeight: 'bold', padding: '3px 10px', borderRadius: '20px', backgroundColor: booking.status === 'Completed' ? '#dcfce7' : booking.status === 'Checked In' ? '#dbeafe' : '#fef9c3', color: booking.status === 'Completed' ? '#166534' : booking.status === 'Checked In' ? '#1d4ed8' : '#854d0e' }}>{booking.status}</span>
                      </div>
                      <p style={{ margin: '0 0 4px 0', color: '#94a3b8', fontSize: '0.85rem' }}>🛏️ Room {booking.room_number} · 👤 {booking.guest_name} ({booking.phone_number}){booking.ic_or_passport ? ` · ID: ${booking.ic_or_passport}` : ''}</p>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontWeight: '500' }}>📅 {new Date(booking.check_in).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })} — {new Date(booking.check_out).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}
                        <span style={{ marginLeft: '8px', backgroundColor: 'var(--tag-bg)', color: 'var(--text-muted)', padding: '2px 8px', borderRadius: '10px', fontSize: '0.78rem', fontWeight: 'bold' }}>
                          {Math.round((new Date(booking.check_out) - new Date(booking.check_in)) / (1000 * 60 * 60 * 24))} nights
                        </span>
                      </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#2563eb' }}>RM {booking.total_price}</div>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', justifyContent: 'flex-end' }}>
                        <button onClick={() => handlePrintReceipt(booking)} style={{ padding: '6px 12px', backgroundColor: 'var(--tag-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem' }}>🖨️ Print Receipt</button>
                        {booking.status === 'Upcoming' && new Date(booking.check_in) > new Date() && (
                          <>
                            <button onClick={() => handleModifyBooking(booking)} style={{ padding: '6px 12px', backgroundColor: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem' }}>Modify Dates</button>
                            <button onClick={() => handleCancelBooking(booking.id)} style={{ padding: '6px 12px', backgroundColor: '#fee2e2', color: '#ef4444', border: '1px solid #f87171', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem' }}>Cancel Booking</button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {bookingToCancel && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '30px', borderRadius: '15px', width: '400px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', textAlign: 'center' }}>
                <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Cancel Booking?</h2>
                <div style={{ display: 'flex', gap: '15px' }}>
                  <button onClick={() => setBookingToCancel(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>No, Keep It</button>
                  <button onClick={confirmCancelBooking} style={{ flex: 1, padding: '12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Yes, Cancel It</button>
                </div>
              </div>
            </div>
            )}

            {bookingToModify && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000 }}>
              <div style={{ backgroundColor: 'var(--card-bg)', padding: '30px', borderRadius: '15px', width: '460px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Modify Booking Dates</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '-5px' }}>
                  Room {bookingToModify.room_number} · {bookingToModify.room_type}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)' }}>Check-in</label>
                    <input
                      type="date"
                      min={today}
                      value={modifyBookingForm.checkIn}
                      onChange={e => {
                        const nextCheckIn = e.target.value;
                        const nextCheckOut = nextCheckIn ? (() => {
                          const dateValue = new Date(nextCheckIn);
                          dateValue.setDate(dateValue.getDate() + bookingToModifyNights);
                          return dateValue.toISOString().split('T')[0];
                        })() : '';
                        setModifyBookingForm({ checkIn: nextCheckIn, checkOut: nextCheckOut });
                      }}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)' }}>Check-out</label>
                    <input
                      type="date"
                      min={modifyBookingForm.checkIn ? (() => { const d = new Date(modifyBookingForm.checkIn); d.setDate(d.getDate() + bookingToModifyNights); return d.toISOString().split('T')[0]; })() : today}
                      value={modifyBookingForm.checkOut}
                      readOnly
                      disabled
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                  Stay length fixed at {bookingToModifyNights} night{bookingToModifyNights !== 1 ? 's' : ''}.
                </div>
                {modifyBookingForm.checkIn && modifyBookingForm.checkOut && (
                  <div style={{ backgroundColor: 'var(--tag-bg)', padding: '14px', borderRadius: '10px', marginBottom: '18px', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      <span>Nights</span>
                      <span>{bookingToModifyNights}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      <span>New total</span>
                      <span style={{ fontWeight: '800', color: '#2563eb' }}>
                        RM {((bookingToModify.room_current_price || (bookingToModify.total_price / Math.max(bookingToModifyNights, 1))) * bookingToModifyNights).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '15px' }}>
                  <button onClick={() => setBookingToModify(null)} style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', color: 'var(--text-primary)', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
                  <button
                    onClick={confirmModifyBooking}
                    disabled={!modifyBookingForm.checkIn || !modifyBookingForm.checkOut}
                    style={{ flex: 1, padding: '12px', backgroundColor: !modifyBookingForm.checkIn || !modifyBookingForm.checkOut ? '#94a3b8' : '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: !modifyBookingForm.checkIn || !modifyBookingForm.checkOut ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
            )}
          </div>
        )}

        {/* STAFF DESK */}
        {view === 'staff' && (
          <div style={{ padding: '40px 10%' }}>
            <h2 style={{ fontSize: '2.2rem', fontWeight: '800', margin: '0 0 20px 0', color: 'var(--text-primary)' }}>Receptionist Desk</h2>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <input type="text" placeholder="Search by guest name or room..." value={bookingSearch} onChange={e => { setBookingSearch(e.target.value); setStaffPage(1); }} style={{ flex: 1, padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '0.9rem', outline: 'none' }} />
              <select value={bookingSearch === '' ? 'all' : bookingSearch} onChange={e => { if (['Upcoming','Checked In','Completed'].includes(e.target.value)) setBookingSearch(e.target.value); else setBookingSearch(''); setStaffPage(1); }} style={{ padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '0.9rem', cursor: 'pointer' }}>
                <option value="all">All Status</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Checked In">Checked In</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            {(() => {
              const filtered = allBookings.filter(b => !bookingSearch || b.guest_name?.toLowerCase().includes(bookingSearch.toLowerCase()) || b.room_number?.toString().includes(bookingSearch) || b.status?.toLowerCase().includes(bookingSearch.toLowerCase()));
              const limit = 10;
              const pages = Math.ceil(filtered.length / limit);
              const curr = Math.min(staffPage, Math.max(pages, 1));
              const displayed = filtered.slice((curr - 1) * limit, curr * limit);
              return (
                <>
                  <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '15px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead style={{ backgroundColor: 'var(--tag-bg)', borderBottom: '2px solid var(--border)' }}>
                        <tr>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Guest Details</th>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Room</th>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Check-In</th>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Check-Out</th>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Status</th>
                          <th style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayed.length === 0 ? (
                          <tr>
                            <td colSpan="6" style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>No bookings found.</td>
                          </tr>
                        ) : displayed.map(booking => (
                          <tr key={`staff-${booking.id}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '20px' }}>
                              <strong style={{ display: 'block', color: 'var(--text-primary)' }}>{booking.guest_name}</strong>
                              <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)' }}>{booking.phone_number}</span>
                              {booking.ic_or_passport && (
                                <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: '500' }}>ID: {booking.ic_or_passport}</span>
                              )}
                            </td>
                            <td style={{ padding: '20px' }}>
                              <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>Room {booking.room_number}</span>
                              <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)' }}>{booking.room_type}</span>
                            </td>
                            <td style={{ padding: '20px', color: 'var(--text-secondary)', fontWeight: '500' }}>{booking.check_in ? new Date(booking.check_in).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                            <td style={{ padding: '20px', color: 'var(--text-secondary)', fontWeight: '500' }}>{booking.check_out ? new Date(booking.check_out).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                            <td style={{ padding: '20px' }}>
                              <span style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: 'bold', backgroundColor: booking.status === 'Completed' ? '#dcfce7' : booking.status === 'Checked In' ? '#dbeafe' : '#fef9c3', color: booking.status === 'Completed' ? '#166534' : booking.status === 'Checked In' ? '#1d4ed8' : '#854d0e' }}>{booking.status}</span>
                            </td>
                            <td style={{ padding: '20px', textAlign: 'right' }}>
                              {booking.status === 'Upcoming' && <button onClick={() => handleUpdateStatus(booking.id, 'Checked In')} style={{ padding: '8px 15px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Check-In</button>}
                              {booking.status === 'Checked In' && <button onClick={() => handleUpdateStatus(booking.id, 'Completed')} style={{ padding: '8px 15px', backgroundColor: '#0f172a', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Check-Out</button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {pages > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', marginTop: '25px' }}>
                      <button
                        disabled={curr === 1}
                        onClick={() => setStaffPage(curr - 1)}
                        style={{
                          padding: '10px 20px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--card-bg)',
                          color: 'var(--text-primary)',
                          cursor: curr === 1 ? 'not-allowed' : 'pointer',
                          opacity: curr === 1 ? 0.5 : 1,
                          fontWeight: 'bold',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        Previous
                      </button>
                      <span style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                        Page <strong>{curr}</strong> of <strong>{pages}</strong> (Total {filtered.length} booking{filtered.length !== 1 ? 's' : ''})
                      </span>
                      <button
                        disabled={curr === pages}
                        onClick={() => setStaffPage(curr + 1)}
                        style={{
                          padding: '10px 20px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--card-bg)',
                          color: 'var(--text-primary)',
                          cursor: curr === pages ? 'not-allowed' : 'pointer',
                          opacity: curr === pages ? 0.5 : 1,
                          fontWeight: 'bold',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* ... LOGIN / REGISTER VIEWS ... */}
{/* --- LOGIN / REGISTER / FORGOT VIEWS --- */}
        {view === 'login' && (
         <div style={{ maxWidth: '400px', margin: '60px auto', padding: '40px', backgroundColor: 'var(--card-bg)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', border: '1px solid var(--border)' }}>
             <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Welcome Back</h2>
             <input type="text" placeholder="Username or Email" style={inputStyle} value={authData.username || ''} onChange={e => setAuthData({...authData, username: e.target.value})} />
             <div style={{ position: 'relative' }}>
               <input
                 type={showAuthPassword ? 'text' : 'password'}
                 placeholder="Password"
                 style={{ ...inputStyle, paddingRight: '86px' }}
                 value={authData.password || ''}
                 onChange={e => setAuthData({...authData, password: e.target.value})}
               />
               <button
                 type="button"
                 onClick={() => setShowAuthPassword(prev => !prev)}
                 style={{
                   position: 'absolute',
                   right: '10px',
                   top: '35%',
                   transform: 'translateY(-50%)',
                   border: 'none',
                   background: 'none',
                   color: '#2563eb',
                   cursor: 'pointer',
                   fontSize: '0.78rem',
                   fontWeight: '700',
                   padding: '4px 6px'
                 }}
                 aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                 title={showAuthPassword ? 'Hide password' : 'Show password'}
               >
                 {showAuthPassword ? '🔓' : '🔒'}
               </button>
             </div>
             <button onClick={() => handleAuth('login')} style={buttonStyle}>Sign In</button>
             
             {/* RESTORED: Links to Forgot Password and Register */}
             <div style={{ textAlign: 'center', marginTop: '15px' }}>
               <button onClick={() => setView('forgot')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}>Forgot Password?</button>
             </div>
             <div style={{ textAlign: 'center', marginTop: '10px' }}>
               <button onClick={() => setView('register')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem' }}>
                 Don't have an account? <span style={{ fontWeight: '800', color: '#2563eb' }}>Register</span>
               </button>
             </div>
           </div>
        )}

        {/* RESTORED: Register View */}
        {view === 'register' && (
         <div style={{ maxWidth: '400px', margin: '60px auto', padding: '40px', backgroundColor: 'var(--card-bg)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', border: '1px solid var(--border)' }}>
             <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Create Account</h2>
             <input type="text" placeholder="Username" style={inputStyle} value={authData.username || ''} onChange={e => setAuthData({...authData, username: e.target.value})} />
             <input type="email" placeholder="Email" style={inputStyle} value={authData.email || ''} onChange={e => setAuthData({...authData, email: e.target.value})} />
             <div style={{ position: 'relative' }}>
               <input
                 type={showAuthPassword ? 'text' : 'password'}
                 placeholder="Password"
                 style={{ ...inputStyle, paddingRight: '86px' }}
                 value={authData.password || ''}
                 onChange={e => setAuthData({...authData, password: e.target.value})}
               />
               <button
                 type="button"
                 onClick={() => setShowAuthPassword(prev => !prev)}
                 style={{
                   position: 'absolute',
                   right: '10px',
                   top: '35%',
                   transform: 'translateY(-50%)',
                   border: 'none',
                   background: 'none',
                   color: '#2563eb',
                   cursor: 'pointer',
                   fontSize: '0.78rem',
                   fontWeight: '700',
                   padding: '4px 6px'
                 }}
                 aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                 title={showAuthPassword ? 'Hide password' : 'Show password'}
               >
                 {showAuthPassword ? '🔓' : '🔒'}
               </button>
             </div>
             <button onClick={() => handleAuth('register')} style={buttonStyle}>Sign Up</button>
             
             <div style={{ textAlign: 'center', marginTop: '15px' }}>
               <button onClick={() => setView('login')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem' }}>
                 Already have an account? <span style={{ fontWeight: '800', color: '#2563eb' }}>Login</span>
               </button>
             </div>
           </div>
        )}

        {/* RESTORED: Forgot Password View */}
        {view === 'forgot' && (
          <div style={{ maxWidth: '400px', margin: '60px auto', padding: '40px', backgroundColor: 'var(--card-bg)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', border: '1px solid var(--border)' }}>
            <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Reset Password</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>Enter your email address and we will send you a link to reset your password.</p>
            <form onSubmit={handleForgotPassword}>
              <input type="email" required placeholder="Email Address" style={inputStyle} value={authData.email || ''} onChange={e => setAuthData({...authData, email: e.target.value})} />
              <button type="submit" style={buttonStyle}>Send Reset Link</button>
            </form>
            
            <div style={{ textAlign: 'center', marginTop: '15px' }}>
              <button onClick={() => setView('login')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}>
                &larr; Back to Login
              </button>
            </div>
          </div>
        )}

        {/* 🌟 NEW: SET NEW PASSWORD VIEW */}
        {view === 'reset' && (
          <div style={{ maxWidth: '400px', margin: '60px auto', padding: '40px', backgroundColor: 'var(--card-bg)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', border: '1px solid var(--border)' }}>
            <h2 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Set New Password</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>Please enter a strong new password for your account.</p>
            <form onSubmit={handleResetPassword}>
              <input type="password" required minLength="6" placeholder="New Password" style={inputStyle} onChange={e => setResetData({...resetData, newPassword: e.target.value})} />
              <button type="submit" style={buttonStyle}>Update Password</button>
            </form>
          </div>
        )}


        {view === 'feedback' && (
          <div style={{ maxWidth: '600px', margin: '60px auto', padding: '0 20px 60px' }}>
            <div style={{ textAlign: 'center', marginBottom: '35px' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>💬</div>
              <h2 style={{ fontSize: '1.8rem', fontWeight: '900', color: 'var(--text-primary)', margin: '0 0 8px 0' }}>Share Your Feedback</h2>
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>Help us improve SmartStay.AI</p>
            </div>
            <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '16px', padding: '35px', border: '1px solid var(--border)', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}>
              <div style={{ marginBottom: '24px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '10px' }}>Overall Experience</div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                  {[1,2,3,4,5].map(star => (
                    <span key={star} onClick={() => setFeedbackForm({...feedbackForm, rating: star})} style={{ fontSize: '2.2rem', cursor: 'pointer', color: star <= feedbackForm.rating ? '#f59e0b' : 'var(--border)', transition: 'transform 0.1s, color 0.1s', transform: star <= feedbackForm.rating ? 'scale(1.2)' : 'scale(1)', userSelect: 'none' }}>★</span>
                  ))}
                </div>
                {feedbackForm.rating > 0 && (
                  <div style={{ marginTop: '8px', fontSize: '0.88rem', fontWeight: '700', color: ['','#ef4444','#f97316','#eab308','#84cc16','#10b981'][feedbackForm.rating] }}>
                    {['','Terrible 😞','Poor 😕','Average 😐','Good 😊','Excellent 🤩'][feedbackForm.rating]}
                  </div>
                )}
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '6px' }}>Category</label>
                <select value={feedbackForm.category} onChange={e => setFeedbackForm({...feedbackForm, category: e.target.value})} style={{ width: '100%', padding: '12px', marginBottom: '0', borderRadius: '6px', border: '1px solid var(--border)', boxSizing: 'border-box', backgroundColor: 'var(--input-bg)', color: 'var(--text-primary)' }}>
                  <option value="general">General</option>
                  <option value="booking">Booking Experience</option>
                  <option value="ui">Website / App</option>
                  <option value="pricing">Pricing</option>
                  <option value="support">Support</option>
                </select>
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '6px' }}>Your Name</label>
                <input value={feedbackForm.name} onChange={e => setFeedbackForm({...feedbackForm, name: e.target.value})} placeholder="Enter your name" style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid var(--border)', boxSizing: 'border-box', backgroundColor: 'var(--input-bg)', color: 'var(--text-primary)' }}/>
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '6px' }}>Email</label>
                <input type="email" value={feedbackForm.email} onChange={e => setFeedbackForm({...feedbackForm, email: e.target.value})} placeholder="your@email.com" style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid var(--border)', boxSizing: 'border-box', backgroundColor: 'var(--input-bg)', color: 'var(--text-primary)' }}/>
              </div>
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '6px' }}>Message</label>
                <textarea value={feedbackForm.message} onChange={e => setFeedbackForm({...feedbackForm, message: e.target.value})} placeholder="Tell us what you think about SmartStay.AI..." rows={4} style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid var(--border)', boxSizing: 'border-box', backgroundColor: 'var(--input-bg)', color: 'var(--text-primary)', resize: 'vertical' }}/>
              </div>
              <button
                disabled={feedbackSubmitting}
                onClick={() => {
                  if (!feedbackForm.rating) { showToast('Please select a star rating.', 'error'); return; }
                  if (!feedbackForm.name.trim() || !feedbackForm.email.trim() || !feedbackForm.message.trim()) { showToast('Please fill in all fields.', 'error'); return; }
                  setFeedbackSubmitting(true)
                  fetch(`${API_BASE_URL}/api/feedback/`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(feedbackForm),
                  })
                  .then(res => res.json())
                  .then(data => {
                    if (data.error) { showToast(data.error, 'error'); }
                    else { showToast('Thank you for your feedback! 🎉'); setFeedbackForm({ name: user?.username || '', email: '', category: 'general', message: '', rating: 0 }); setView('home'); }
                  })
                  .catch(() => showToast('Something went wrong.', 'error'))
                  .finally(() => setFeedbackSubmitting(false))
                }}
                style={{ width: '100%', padding: '12px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: feedbackSubmitting ? 'not-allowed' : 'pointer', fontWeight: 'bold', opacity: feedbackSubmitting ? 0.7 : 1 }}
              >
                {feedbackSubmitting ? 'Sending...' : 'Submit Feedback 💬'}
              </button>
            </div>
          </div>
        )}

      </main>

      {/* --- ROOM DETAILS MODAL --- */}
      {viewingRoom && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'var(--card-bg)', padding: '0', borderRadius: '15px', width: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
            
            <div style={{ height: '250px', backgroundColor: '#e2e8f0', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {viewingRoom.image ? <img src={getMediaUrl(viewingRoom.image)} alt="Room" decoding="async" style={{width: '100%', height: '100%', objectFit: 'cover'}}/> : <span style={{ color: '#94a3b8' }}>[ High-Resolution Suite Image ]</span>}
              <button onClick={() => setViewingRoom(null)} style={{ position: 'absolute', top: '15px', right: '15px', background: 'rgba(255,255,255,0.9)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', fontWeight: 'bold' }}>X</button>
            </div>

            <div style={{ padding: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '15px' }}>
                <div>
                  <h2 style={{ color: '#000000', margin: '0 0 5px 0', fontSize: '1.8rem' }}>{viewingRoom.room_type.name}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                    <p style={{ color: '#2563eb', margin: 0, fontWeight: '600' }}>📍 {viewingRoom.room_type.view_type || 'City Skyline View'}</p>
                    <span style={{ color: '#e2e8f0' }}>|</span>
                    <StarRating rating={viewingRoom.avg_rating} count={viewingRoom.review_count} size="lg" />
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 'bold', textTransform: 'uppercase' }}>Current AI Rate</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: '900', color: 'var(--text-primary)' }}>RM {viewingRoom.current_price}</div>
                </div>
              </div>

              <p style={{ color: 'var(--text-secondary)', lineHeight: '1.6', marginBottom: '25px' }}>{viewingRoom.room_type.description}</p>
              
              <div style={{ marginBottom: '30px' }}>
                <h4 style={{ margin: '0 0 10px 0', color: 'var(--text-primary)' }}>Room Amenities & Features</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                  <span style={{ backgroundColor: 'var(--tag-bg)', color: 'var(--text-secondary)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600' }}>🛏️ {viewingRoom.room_type.bed_type || 'Standard Bed'}</span>
                  <span style={{ backgroundColor: 'var(--tag-bg)', color: 'var(--text-secondary)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600' }}>👥 Up to {viewingRoom.room_type.capacity} Guests</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {(viewingRoom.room_type.amenities || []).length === 0 ? (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No additional amenities listed for this suite.</span>
                  ) : (
                    viewingRoom.room_type.amenities.map((amenity, index) => (
                      <span
                        key={`${amenity.name}-${index}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          backgroundColor: '#eff6ff',
                          color: '#1d4ed8',
                          padding: '4px 10px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          border: '1px solid #bfdbfe'
                        }}
                      >
                        <span>{amenity.icon}</span>
                        <span>{amenity.name}</span>
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* 🌟 GUEST REVIEWS & FEEDBACK SECTION 🌟 */}
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '20px', marginBottom: '25px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '15px' }}>
                  <h4 style={{ margin: 0, color: 'var(--text-primary)' }}>Guest Reviews ({reviews.length})</h4>
                  {viewingRoom.avg_rating && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#fef9c3', padding: '6px 14px', borderRadius: '20px', border: '1px solid #fde68a' }}>
                      <span style={{ fontSize: '1.1rem', fontWeight: '900', color: '#854d0e' }}>{viewingRoom.avg_rating.toFixed(1)}</span>
                      <span style={{ color: '#f59e0b', fontSize: '0.95rem' }}>{'★'.repeat(Math.round(viewingRoom.avg_rating))}</span>
                      <span style={{ fontSize: '0.78rem', color: '#92400e' }}>avg · {viewingRoom.review_count} review{viewingRoom.review_count !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                </div>
                
                <div style={{ maxHeight: '200px', overflowY: 'auto', marginBottom: '20px', paddingRight: '10px' }}>
                  {reviews.length === 0 ? (
                    <p style={{ color: '#94a3b8', fontSize: '0.9rem', fontStyle: 'italic' }}>No reviews yet. Be the first to review!</p>
                  ) : (
                  reviews.map(rev => (
                      <div key={rev.id} style={{ marginBottom: '12px', backgroundColor: 'var(--tag-bg)', borderRadius: '10px', padding: '14px 16px', border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#2563eb', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.85rem' }}>
                              {rev.username[0].toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: '700', fontSize: '0.88rem', color: 'var(--text-primary)' }}>{rev.username}</div>
                              <div style={{ color: '#f59e0b', fontSize: '0.8rem', lineHeight: 1 }}>{'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}</div>
                            </div>
                          </div>
                          <div style={{ backgroundColor: rev.rating >= 4 ? '#dcfce7' : rev.rating === 3 ? '#fef9c3' : '#fee2e2', color: rev.rating >= 4 ? '#166534' : rev.rating === 3 ? '#854d0e' : '#991b1b', padding: '3px 10px', borderRadius: '20px', fontSize: '0.72rem', fontWeight: '700' }}>
                            {rev.rating === 5 ? 'Excellent' : rev.rating === 4 ? 'Good' : rev.rating === 3 ? 'Average' : rev.rating === 2 ? 'Poor' : 'Terrible'}
                          </div>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5', fontStyle: 'italic' }}>"{rev.comment}"</p>
                      </div>
                    ))
                  )}
                </div>

                {user ? (
                  <ReviewForm
                    reviewForm={reviewForm}
                    setReviewForm={setReviewForm}
                    onSubmit={handleSubmitReview}
                    submitting={reviewSubmitting}
                  />
                ) : (
                  <div style={{ backgroundColor: 'var(--tag-bg)', padding: '15px', borderRadius: '10px', textAlign: 'center', border: '1px dashed var(--border)' }}>
                    <p style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>You must be logged in to leave a review.</p>
                    <button onClick={() => { setViewingRoom(null); setView('login'); }} style={{ padding: '8px 15px', backgroundColor: 'var(--card-bg)', color: '#2563eb', border: '1px solid #2563eb', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>Login Now</button>
                  </div>
                )}
              </div>

              {priceHistory.length > 1 && (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ fontWeight: '700', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>🤖 AI Price History</div>
                  <div style={{ backgroundColor: 'var(--tag-bg)', borderRadius: '10px', padding: '12px' }}>
                    {(() => {
                      const prices = priceHistory.map(h => h.price)
                      const min = Math.min(...prices), max = Math.max(...prices)
                      const range = max - min || 1
                      const w = 100 / (prices.length - 1)
                      const pts = prices.map((p, i) => `${i * w},${100 - ((p - min) / range) * 100}`).join(' ')
                      const last = prices[prices.length - 1], first = prices[0]
                      return (
                        <>
                          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height: '60px', display: 'block' }}>
                            <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3"/><stop offset="100%" stopColor="#3b82f6" stopOpacity="0"/></linearGradient></defs>
                            <polygon points={`0,100 ${pts} 100,100`} fill="url(#pg)"/>
                            <polyline points={pts} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                            {prices.map((p, i) => <circle key={i} cx={i * w} cy={100 - ((p - min) / range) * 100} r="2.5" fill="#2563eb"/>)}
                          </svg>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                            <span>{priceHistory[0].date}</span>
                            <span style={{ fontWeight: '800', color: last > first ? '#ef4444' : '#10b981' }}>RM {last} {last > first ? '▲ High Demand' : '▼ Normal Rate'}</span>
                            <span>{priceHistory[priceHistory.length - 1].date}</span>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                </div>
              )}

              <button 
                onClick={() => {
                  if (user) { setSelectedRoom(viewingRoom); setViewingRoom(null); setAvailabilityStatus(null); setAvailabilityError(''); } 
                  else { setViewingRoom(null); setView('login'); }
                }} 
                style={{ width: '100%', padding: '15px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '1.1rem' }}>
                {user ? 'Book Now' : 'Login to Book'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STRIPE CHECKOUT MODAL HERE (Unchanged logic) */}
      {selectedRoom && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: '15px', width: '450px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ marginTop: 0 }}>Checkout: Room {selectedRoom.room_number}</h2>
            
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '5px' }}>Full Legal Name (as per IC/Passport)</label>
              <input type="text" required value={bookingForm.guestName} onChange={e => setBookingForm({...bookingForm, guestName: e.target.value})} style={inputStyle} />
            </div>
            
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '5px' }}> Contact Number </label>
              <input type="tel" required placeholder="e.g. 0123456789" value={bookingForm.phone} style={inputStyle} onChange={e => {const onlyNums = e.target.value.replace(/[^0-9]/g, ''); setBookingForm({...bookingForm, phone: onlyNums}); }} />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '5px' }}>IC / Passport Number</label>
              <input type="text" required placeholder="e.g. 950101-14-1234 or Passport No." value={bookingForm.icOrPassport} style={inputStyle} onChange={e => setBookingForm({...bookingForm, icOrPassport: e.target.value})} />
            </div>

            <div style={{ display: 'flex', gap: '15px', marginBottom: '15px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '5px' }}>Check-in</label>
                <input type="date" min={today} value={bookingForm.checkIn} style={inputStyle} onChange={e => {
                  setBookingForm({...bookingForm, checkIn: e.target.value, checkOut: ''});
                  setAvailabilityStatus(null); setAvailabilityError('');
                }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '5px' }}>Check-out</label>
                <input type="date" min={bookingForm.checkIn ? (() => { const d = new Date(bookingForm.checkIn); d.setDate(d.getDate()+1); return d.toISOString().split('T')[0]; })() : today} value={bookingForm.checkOut} style={inputStyle} onChange={e => {
                  const co = e.target.value;
                  setBookingForm({...bookingForm, checkOut: co});
                  if (bookingForm.checkIn && co) checkAvailability(bookingForm.checkIn, co, selectedRoom.id);
                }} />
              </div>
            </div>

            {/* ── Availability indicator ── */}
            {availabilityStatus === 'checking' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', backgroundColor: 'var(--tag-bg)', borderRadius: '8px', marginBottom: '15px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                ⏳ Checking availability...
              </div>
            )}
            {availabilityStatus === 'available' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: '8px', marginBottom: '15px', fontSize: '0.85rem', color: '#166534', fontWeight: 'bold' }}>
                ✅ Room is available for your selected dates!
              </div>
            )}
            {availabilityStatus === 'unavailable' && (
              <div style={{ padding: '12px 14px', backgroundColor: '#fee2e2', border: '1px solid #fecaca', borderRadius: '8px', marginBottom: '15px' }}>
                <div style={{ fontWeight: 'bold', color: '#dc2626', fontSize: '0.9rem', marginBottom: '3px' }}>❌ {availabilityError}</div>
                <div style={{ fontSize: '0.8rem', color: '#ef4444' }}>Please select different dates to proceed.</div>
              </div>
            )}

            <div style={{ backgroundColor: 'var(--tag-bg)', padding: '15px', borderRadius: '8px', marginBottom: '25px', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.2rem' }}>
                <span>Total Due</span>
                <span>RM {totalPrice}</span>
              </div>
            </div>
            <Elements stripe={stripePromise}>
              <CheckoutForm
                user={user}
                selectedRoom={selectedRoom}
                bookingForm={bookingForm}
                totalPrice={totalPrice}
                nights={nights}
                onSuccess={(confirmation) => {
                  setSelectedRoom(null);
                  setConfirmedBooking(confirmation);
                  fetchMyBookings(user.token);
                  fetchRooms();
                }}
                onCancel={() => setSelectedRoom(null)}
              />
            </Elements>
          </div>
        </div>
      )}

{/* ===== BOOKING CONFIRMATION PAGE (shown after successful payment) ===== */}
      {confirmedBooking && (
        <BookingConfirmationPage
          confirmation={confirmedBooking}
          darkMode={darkMode}
          onViewBookings={() => {
            setConfirmedBooking(null);
            setView('bookings');
            fetchMyBookings(user.token);
          }}
          onBackHome={() => {
            setConfirmedBooking(null);
            setView('home');
          }}
        />
      )}

{/* ===== SITE FOOTER ===== */}
      {!user?.is_superuser && !user?.is_staff && (
        <footer style={{ backgroundColor: '#0f172a', color: 'white', padding: '50px 10% 30px', marginTop: '60px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '40px', marginBottom: '40px' }}>
            <div>
              <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'white', marginBottom: '12px' }}>SMARTSTAY<span style={{ color: '#3b82f6' }}>.AI</span></div>
              <p style={{ color: '#94a3b8', lineHeight: '1.7', fontSize: '0.9rem', margin: 0 }}>Experience the future of hotel booking, powered by intelligent dynamic pricing and personalised recommendations. Every stay, optimised for you.</p>
            </div>
            <div>
              <div style={{ fontWeight: 'bold', marginBottom: '15px', fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '1px' }}>Quick Links</div>
              {[['🏠 Home', 'home'], ['📅 My Bookings', 'bookings'], ['👤 Profile', 'profile']].map(([label, v]) => (
                <div key={v} onClick={() => { if (v === 'bookings' || v === 'profile') { if (user) { setView(v); if (v === 'bookings') fetchMyBookings(user.token); if (v === 'profile') fetchProfile(user.token); } } else setView(v); }} style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '8px', cursor: 'pointer', transition: 'color 0.2s' }} onMouseEnter={e => e.target.style.color = 'white'} onMouseLeave={e => e.target.style.color = '#94a3b8'}>{label}</div>
              ))}
            </div>
            <div>
              <div style={{ fontWeight: 'bold', marginBottom: '15px', fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '1px' }}>Contact</div>
              <div style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: '1.9' }}>
                <div>📍 Malacca, Malaysia</div>
                <div>📞 +60 12-345 6789</div>
                <div>✉️ smartai@gmail.com</div>
                <div>🕐 24/7 Support</div>
              </div>
            </div>
          </div>
          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>© 2026 SmartStay.AI — All rights reserved.</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Powered by AI Dynamic Pricing 🤖</div>
          </div>
        </footer>
      )}

    </div>
  );
}
