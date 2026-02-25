import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { AuthModal } from '@/components/auth/AuthModal'
import { supabase } from '@/lib/supabase'
import { ChevronLeft, Loader2, FileDown, CreditCard, Banknote, ShoppingBag } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

export default function Checkout() {
    const { items, totalAmount, clearCart } = useCart();
    const { user } = useAuth();
    const navigate = useNavigate()
    const { toast } = useToast()

    const FORM_KEY = 'elite_checkout_form'

    const [studentName, setStudentName] = useState(() => {
        try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}').name || '' } catch { return '' }
    })
    const [studentGrade, setStudentGrade] = useState(() => {
        try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}').grade || '' } catch { return '' }
    })
    const [studentSection, setStudentSection] = useState(() => {
        try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}').section || '' } catch { return '' }
    })
    const [phoneNumber, setPhoneNumber] = useState(() => {
        try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}').phone || '' } catch { return '' }
    })
    const [paymentMethod, setPaymentMethod] = useState<'offline' | 'upi'>(() => {
        try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}').payment || 'offline' } catch { return 'offline' }
    })
    const [errors, setErrors] = useState<{ [key: string]: string }>({})
    const [loading, setLoading] = useState(false)
    const [authModalOpen, setAuthModalOpen] = useState(false)

    // Save form to sessionStorage so it survives Google OAuth redirect
    const saveForm = () => {
        sessionStorage.setItem(FORM_KEY, JSON.stringify({
            name: studentName,
            grade: studentGrade,
            section: studentSection,
            phone: phoneNumber,
            payment: paymentMethod,
        }))
    }

    // After successful login redirect back, auto-open confirm if form was filled
    useEffect(() => {
        if (user) {
            sessionStorage.removeItem(FORM_KEY)
        }
    }, [user])

    const school = items.length > 0 ? items[0].school : null

    const generatePDF = (orderCode: string) => {
        try {
            const doc = new jsPDF()
            doc.setFontSize(20)
            doc.text('Elite Creations', 14, 20)
            doc.setFontSize(10)
            doc.text(`Order #: ${orderCode}`, 14, 28)
            doc.text(`Date: ${new Date().toLocaleDateString()}`, 150, 28)
            doc.text(`Student: ${studentName}`, 14, 40)
            doc.text(`Grade: ${studentGrade}${studentSection ? ` – Section ${studentSection}` : ''}`, 14, 46)
            doc.text(`Phone: ${phoneNumber}`, 14, 52)
            doc.text(`School: ${school?.name}`, 14, 58)

            autoTable(doc, {
                startY: 70,
                head: [['Item', 'Size / Colour', 'Qty', 'Price', 'Total']],
                body: items.map(item => [
                    item.uniform.item_name,
                    item.color ? `${item.size} (${item.color})` : item.size,
                    item.quantity,
                    `₹${item.uniform.price}`,
                    `₹${item.uniform.price * item.quantity}`,
                ]),
                theme: 'grid',
            })

            const finalY = (doc as any).lastAutoTable.finalY || 120
            doc.text(`Total: ₹${totalAmount}`, 150, finalY + 10)
            doc.save(`Receipt-${orderCode}.pdf`)
        } catch (error) {
            console.error('PDF generation error:', error);
        }
    }

    const validateForm = () => {
        const newErrors: { [key: string]: string } = {}
        if (!studentName.trim()) newErrors.name = "Student name is required"
        if (!studentGrade.trim()) newErrors.grade = "Grade is required"
        if (!phoneNumber.trim()) newErrors.phone = "Phone number is required"
        else if (!/^\d{10}$/.test(phoneNumber)) newErrors.phone = "Phone must be 10 digits"
        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    async function handleConfirmOrder() {
        // Require login before confirming
        if (!user) {
            saveForm()         // ← save form before Google redirect
            setAuthModalOpen(true);
            return;
        }

        if (!validateForm()) {
            toast({ title: 'Validation Error', description: 'Please fix the errors below', variant: 'destructive' })
            return
        }

        setLoading(true)
        const orderCode = `SU-${Date.now()}`

        try {
            const { data: order, error } = await supabase
                .from('orders')
                .insert({
                    order_code: orderCode,
                    student_name: studentName,
                    grade: studentGrade,
                    section: studentSection || null,
                    phone: phoneNumber,
                    school_id: school!.id,
                    total_amount: totalAmount,
                    payment_method: paymentMethod,
                    status: 'confirmed',
                    fulfillment_status: 'pending_pickup',
                    user_id: user?.id ?? null,
                })
                .select('id')
                .single()

            if (error) throw error;

            const orderItems = items.map(item => ({
                order_id: order.id,
                uniform_id: item.uniform.id,
                item_name: item.uniform.item_name,
                size: item.size,
                color: item.color ?? null,
                quantity: item.quantity,
                price: item.uniform.price,
            }))

            const { error: itemsError } = await supabase.from('order_items').insert(orderItems)
            if (itemsError) throw itemsError

            for (const item of items) {
                await supabase.rpc('decrement_stock', {
                    p_uniform_id: item.uniform.id,
                    p_size: item.size,
                    p_quantity: item.quantity
                });
            }

            generatePDF(orderCode)
            clearCart()
            toast({ title: 'Order placed successfully!', description: 'Receipt downloaded and order confirmed.' })

            setTimeout(() => {
                navigate(`/order-confirmation/${orderCode}`, {
                    state: {
                        orderNumber: orderCode,
                        studentName,
                        studentClass: studentGrade,
                        phoneNumber,
                        schoolId: school!.id,
                        schoolName: school!.name,
                        items: items.map(item => ({
                            productId: item.uniform.id,
                            productName: item.uniform.item_name,
                            size: item.size,
                            color: item.color ?? null,
                            quantity: item.quantity,
                            unitPrice: item.uniform.price,
                            totalPrice: item.uniform.price * item.quantity
                        })),
                        totalAmount,
                        paymentMode: paymentMethod,
                        createdAt: new Date().toISOString()
                    },
                })
            }, 1500)

        } catch (e: any) {
            console.error('Order error:', e)
            toast({
                title: 'Order failed',
                description: e?.message || 'Unknown error occurred',
                variant: 'destructive'
            })
        } finally {
            setLoading(false)
        }
    }

    if (!school) {
        return (
            <Layout showCart={false}>
                <div className="min-h-screen flex flex-col items-center justify-center p-4">
                    <ShoppingBag className="w-16 h-16 text-gray-300 mb-4" />
                    <h2 className="text-xl font-semibold mb-2">Cart is empty</h2>
                    <Link to="/" className="text-blue-600 hover:underline">Return to Home</Link>
                </div>
            </Layout>
        )
    }

    return (
        <Layout showCart={false}>
            <div className="min-h-screen bg-gray-50 py-10 px-4">
                <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-8">
                    {/* Student Details Form */}
                    <div className="bg-white p-6 rounded-xl shadow">
                        <div className="flex items-center gap-2 mb-6">
                            <ChevronLeft className="w-5 h-5" />
                            <Link to="/" className="text-sm font-medium hover:underline">Back to Schools</Link>
                        </div>

                        <h2 className="text-xl font-bold mb-4">Student Details</h2>

                        <div className="space-y-4">
                            <div>
                                <input
                                    className="w-full border p-3 rounded"
                                    placeholder="Student Name"
                                    value={studentName}
                                    onChange={e => setStudentName(e.target.value)}
                                />
                                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
                            </div>

                            <div>
                                <input
                                    className="w-full border p-3 rounded"
                                    placeholder="Grade / Class *"
                                    value={studentGrade}
                                    onChange={e => setStudentGrade(e.target.value)}
                                />
                                {errors.grade && <p className="text-red-500 text-sm mt-1">{errors.grade}</p>}
                            </div>

                            <div>
                                <input
                                    className="w-full border p-3 rounded"
                                    placeholder="Section (optional) — e.g. A, B, C"
                                    value={studentSection}
                                    onChange={e => setStudentSection(e.target.value)}
                                />
                                <p className="text-xs text-gray-400 mt-1 ml-1">Section is optional</p>
                            </div>

                            <div>
                                <input
                                    className="w-full border p-3 rounded"
                                    placeholder="Phone Number"
                                    value={phoneNumber}
                                    onChange={e => setPhoneNumber(e.target.value)}
                                />
                                {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone}</p>}
                            </div>

                            <div>
                                <h3 className="font-semibold mb-2">Payment Method</h3>
                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setPaymentMethod('offline')}
                                        className={`flex items-center gap-2 p-3 border rounded ${paymentMethod === 'offline' ? 'border-black bg-gray-50' : 'border-gray-200'}`}
                                    >
                                        <Banknote className="w-4 h-4" />
                                        Cash
                                    </button>
                                    <button
                                        onClick={() => setPaymentMethod('upi')}
                                        className={`flex items-center gap-2 p-3 border rounded ${paymentMethod === 'upi' ? 'border-black bg-gray-50' : 'border-gray-200'}`}
                                    >
                                        <CreditCard className="w-4 h-4" />
                                        UPI
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Order Summary */}
                    <div className="bg-white p-6 rounded-xl shadow">
                        <h2 className="text-xl font-bold mb-4">Order Summary</h2>

                        <div className="space-y-3 mb-6">
                            {items.map((item) => (
                                <div key={`${item.uniform.id}-${item.size}-${item.color ?? ''}`} className="flex justify-between items-start">
                                    <div>
                                        <p className="font-medium">{item.uniform.item_name}</p>
                                        <p className="text-sm text-gray-600">
                                            Size: {item.size}
                                            {item.color && <span className="ml-1 font-semibold text-gray-800">({item.color})</span>}
                                            {' '}| Qty: {item.quantity}
                                        </p>
                                    </div>
                                    <p className="font-semibold">₹{item.uniform.price * item.quantity}</p>
                                </div>
                            ))}
                        </div>

                        <div className="border-t pt-4">
                            <div className="flex justify-between items-center text-lg font-bold">
                                <span>Total</span>
                                <span>₹{totalAmount}</span>
                            </div>
                        </div>

                        {!user && (
                            <p className="text-sm text-amber-600 mt-3 bg-amber-50 border border-amber-200 rounded p-2">
                                ⚠️ You must be signed in to confirm your order.
                            </p>
                        )}

                        <button
                            onClick={handleConfirmOrder}
                            disabled={loading}
                            className="w-full bg-black text-white py-3 mt-6 flex justify-center items-center gap-2 disabled:opacity-50 rounded"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <FileDown className="w-4 h-4" />
                                    {user ? 'Download Receipt & Confirm Order' : 'Sign In to Confirm Order'}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <AuthModal
                open={authModalOpen}
                onOpenChange={setAuthModalOpen}
                reason="to complete your order"
            />
        </Layout>
    )
}
