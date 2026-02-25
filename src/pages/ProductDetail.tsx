import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Uniform, ColorVariant } from '@/types';
import { supabase } from '@/lib/supabase';
import { useCart } from '@/contexts/CartContext';
import { ChevronLeft, Minus, Plus, ShoppingBag, Truck, RefreshCw, Shield, Check } from 'lucide-react';
import { logError } from '@/lib/errorHandler';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SIZES = ['20', '22', '24', '26', '28', '30', '32', '34', '36', '38', '40', '42', '44'];

// Helper to generate sizing ranges
const generateRange = (start: number, end: number, step: number = 2) => {
  const range = [];
  for (let i = start; i <= end; i += step) {
    range.push(i);
  }
  return range;
};

export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>();
  const [uniform, setUniform] = useState<Uniform | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [school, setSchool] = useState<any>(null);
  const [added, setAdded] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<ColorVariant | null>(null);

  // Dual Sizing State
  const [waist, setWaist] = useState('');
  const [length, setLength] = useState('');

  const { addItem } = useCart();
  const { toast } = useToast();

  useEffect(() => {
    async function fetchUniform() {
      if (!productId) return;

      const { data, error } = await supabase
        .from('uniforms')
        .select('*, schools(*)')
        .eq('id', productId)
        .single();

      if (error) {
        logError('FetchUniform', error);
      } else {
        setUniform(data);
        setSchool(data.schools);

        // If item has colour variants, auto-select the first one with an image
        if (data.colors && data.colors.length > 0) {
          const firstWithImage = data.colors.find((c: any) => c.image_url) ?? data.colors[0];
          setSelectedColor(firstWithImage);
          setActiveImage(firstWithImage.image_url ?? data.image_urls?.[0] ?? data.image_url);
        } else if (data.image_urls && data.image_urls.length > 0) {
          setActiveImage(data.image_urls[0]);
        } else {
          setActiveImage(data.image_url);
        }
      }
      setLoading(false);
    }

    fetchUniform();
  }, [productId]);

  // Determine if product requires dual sizing
  const isDualSizing = uniform && (
    uniform.item_name.toLowerCase().includes('pant') ||
    uniform.item_name.toLowerCase().includes('skirt') ||
    uniform.item_name.toLowerCase().includes('pino') ||
    uniform.item_name.toLowerCase().includes('short')
  );

  // Update selectedSize when waist/length changes for dual sizing items
  // Update selectedSize based on size_config or legacy logic
  useEffect(() => {
    if (uniform?.size_config) {
      if (uniform.size_config.type === 'single') {
        // For single, selectedSize is set directly by the dropdown onChange
        // So we don't need to do anything here unless we want to sync state
      } else if (uniform.size_config.type === 'dual') {
        if (waist && length) {
          const dims = uniform.size_config.dimensions;
          const name1 = dims[0]?.name || '';
          const name2 = dims[1]?.name || '';
          const isWL = (name1.toLowerCase().includes('waist') && name2.toLowerCase().includes('length'));

          if (isWL) {
            setSelectedSize(`W${waist} L${length}`);
          } else {
            setSelectedSize(`${waist} ${length}`);
          }
        } else {
          setSelectedSize('');
        }
      }
    } else if (isDualSizing) {
      // Legacy fallback
      if (waist && length) {
        setSelectedSize(`W${waist} L${length}`);
      } else {
        setSelectedSize('');
      }
    }
  }, [waist, length, isDualSizing, uniform]);

  const handleAddToCart = () => {
    if (!selectedSize) {
      toast({
        title: 'Select Size',
        description: 'Please select a size to continue.',
        variant: 'destructive',
      });
      return;
    }

    if (uniform && school) {
      // Pass selected colour name so it shows everywhere in the order pipeline
      const colorName = selectedColor?.name ?? null;
      addItem(uniform, selectedSize, school, quantity, colorName);
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
      toast({
        title: 'Added to Cart',
        description: `${uniform.item_name}${colorName ? ` (${colorName})` : ''} added to your cart.`,
      });
    }
  };

  const getWaistRange = () => {
    if (!uniform) return [];
    if (uniform.item_name.toLowerCase().includes('skirt')) {
      return generateRange(26, 34, 2);
    }
    if (uniform.item_name.toLowerCase().includes('short')) {
      return generateRange(9, 18, 1); // Shorts sizes 9-18
    }
    if (uniform.item_name.toLowerCase().includes('pino')) {
      return generateRange(24, 38, 2); // Pinos sizes 24-38
    }
    // Pants default
    return generateRange(26, 42, 2);
  };

  const getLengthRange = () => {
    if (!uniform) return [];
    if (uniform.item_name.toLowerCase().includes('skirt') || uniform.item_name.toLowerCase().includes('pino')) {
      return generateRange(20, 28, 2);
    }
    if (uniform.item_name.toLowerCase().includes('short')) {
      // Assuming standard length or not applicable, but keeping range for consistency if UI asks
      return generateRange(10, 20, 1);
    }
    // Pants default
    return generateRange(22, 44, 2);
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </Layout>
    );
  }

  if (!uniform) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">Product not found</h1>
          <Link to="/" className="text-accent hover:underline">Back to Home</Link>
        </div>
      </Layout>
    );
  }

  const getCategoryEmoji = () => {
    switch (uniform.item_name.toLowerCase()) {
      case 'shirt': return '👔';
      case 'pant': return '👖';
      case 'skirt': return '🩱';
      case 'blazer': return '🧥';
      case 'short': return '🩳';
      case 'pino': return '👗';
      default: return '👕';
    }
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-8">
          <Link to="/" className="hover:text-foreground transition-colors">Schools</Link>
          <span>/</span>
          {school && (
            <>
              <Link to={`/school/${school.id}`} className="hover:text-foreground transition-colors">{school.name}</Link>
              <span>/</span>
            </>
          )}
          <span className="text-foreground">{uniform.item_name}</span>
        </nav>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {/* Image */}
          {/* Image & Gallery */}
          <div className="space-y-4">
            <div className="aspect-[3/4] bg-secondary flex items-center justify-center rounded-sm overflow-hidden bg-gradient-to-br from-secondary via-muted to-secondary relative">
              {activeImage ? (
                <img src={activeImage} alt={uniform.item_name} className="w-full h-full object-cover transition-all duration-300" />
              ) : (
                <span className="text-8xl">{getCategoryEmoji()}</span>
              )}
            </div>

            {/* Thumbnail Gallery */}
            {uniform.image_urls && uniform.image_urls.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-2">
                {uniform.image_urls.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImage(img)}
                    className={`relative w-20 h-20 flex-shrink-0 rounded-sm overflow-hidden border-2 transition-all ${activeImage === img ? 'border-foreground shadow-sm' : 'border-transparent hover:border-muted-foreground'}`}
                  >
                    <img src={img} alt={`${uniform.item_name} view ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="fade-in">
            <div className="mb-6">
              <p className="text-sm text-muted-foreground mb-2">{school?.name}</p>
              <h1 className="text-3xl font-bold mb-2">{uniform.item_name}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                <span className="bg-secondary px-2 py-1 rounded capitalize">{uniform.type}</span>
                <span className="bg-secondary px-2 py-1 rounded capitalize">{uniform.category}</span>
              </div>
              <p className="text-2xl font-bold mb-4">₹{uniform.price.toLocaleString()}</p>

              {uniform.description && (
                <div className="bg-secondary/40 rounded-lg px-4 py-3 mb-2">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">About this item</p>
                  <p className="text-base text-foreground leading-relaxed">{uniform.description}</p>
                </div>
              )}

              {/* Colour Variants */}
              {uniform.colors && uniform.colors.length > 0 && (
                <div className="mb-4">
                  <p className="text-sm font-semibold mb-2">
                    Colour
                    {selectedColor && (
                      <span className="ml-2 font-normal text-muted-foreground">{selectedColor.name}</span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {uniform.colors.map(color => {
                      const isSelected = selectedColor?.name === color.name;
                      return (
                        <button
                          key={color.name}
                          type="button"
                          title={color.name}
                          onClick={() => {
                            setSelectedColor(color);
                            if (color.image_url) setActiveImage(color.image_url);
                          }}
                          className={`w-8 h-8 rounded-full border-2 transition-all ${isSelected
                            ? 'border-black scale-110 shadow-md'
                            : 'border-gray-200 hover:border-gray-400'
                            }`}
                          style={{ backgroundColor: color.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Size Selection */}
            <div className="mb-8">
              <h3 className="font-medium mb-3">Select Size</h3>

              {uniform.size_config ? (
                // DYNAMIC SIZE CONFIGURATION
                <div className={`grid gap-4 ${uniform.size_config.type === 'dual' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {uniform.size_config.dimensions.map((dim, idx) => {
                    const isWaist = dim.name.toLowerCase().includes('waist');
                    const isLength = dim.name.toLowerCase().includes('length');
                    const val = isWaist ? waist : isLength ? length : selectedSize;
                    const setVal = isWaist ? setWaist : isLength ? setLength : setSelectedSize;

                    // If it's a single dimension but not waist/length named, we treat it as the main size
                    // For dual dimension, we map 0->waist, 1->length simplistically or by name
                    // Actually, let's just use local state for dynamic dims. 
                    // To keep it simple without complex dynamic state map:
                    // If type is dual:
                    //   Dim 0 -> setWaist
                    //   Dim 1 -> setLength
                    // If type is single:
                    //   Dim 0 -> setSelectedSize

                    let currentValue = '';
                    let handleChange = (e: any) => { };

                    if (uniform.size_config!.type === 'dual') {
                      if (idx === 0) {
                        currentValue = waist;
                        handleChange = (e) => setWaist(e.target.value);
                      } else {
                        currentValue = length;
                        handleChange = (e) => setLength(e.target.value);
                      }
                    } else {
                      currentValue = selectedSize;
                      handleChange = (e) => setSelectedSize(e.target.value);
                    }

                    return (
                      <div key={idx}>
                        <label className="text-sm text-muted-foreground mb-1 block">{dim.name}</label>
                        <div className="relative">
                          <select
                            className="w-full p-3 border border-border rounded-sm bg-background appearance-none cursor-pointer focus:border-foreground focus:outline-none"
                            value={currentValue}
                            onChange={handleChange}
                          >
                            <option value="" disabled>Select {dim.name}</option>
                            {dim.values.map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                            <ChevronLeft className="w-4 h-4 -rotate-90" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                // FALLBACK TO LEGACY LOGIC
                isDualSizing ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">Waist (in)</label>
                      <div className="relative">
                        <select
                          className="w-full p-3 border border-border rounded-sm bg-background appearance-none cursor-pointer focus:border-foreground focus:outline-none"
                          value={waist}
                          onChange={(e) => setWaist(e.target.value)}
                        >
                          <option value="" disabled>Select Waist</option>
                          {getWaistRange().map(s => (
                            <option key={s} value={s}>{s}"</option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                          <ChevronLeft className="w-4 h-4 -rotate-90" />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground mb-1 block">Length (in)</label>
                      <div className="relative">
                        <select
                          className="w-full p-3 border border-border rounded-sm bg-background appearance-none cursor-pointer focus:border-foreground focus:outline-none"
                          value={length}
                          onChange={(e) => setLength(e.target.value)}
                        >
                          <option value="" disabled>Select Length</option>
                          {getLengthRange().map(s => (
                            <option key={s} value={s}>{s}"</option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                          <ChevronLeft className="w-4 h-4 -rotate-90" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">Size</label>
                    <div className="relative">
                      <select
                        className="w-full p-3 border border-border rounded-sm bg-background appearance-none cursor-pointer focus:border-foreground focus:outline-none"
                        value={selectedSize}
                        onChange={(e) => setSelectedSize(e.target.value)}
                      >
                        <option value="" disabled>Select Size</option>
                        {SIZES.map(size => (
                          <option key={size} value={size}>{size}</option>
                        ))}
                      </select>
                      <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                        <ChevronLeft className="w-4 h-4 -rotate-90" />
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {/* Stock Display & Logic */}
            {selectedSize && (
              <div className="mb-4">
                {(() => {
                  // Check if stock is managed: must be non-null AND have at least one key configured
                  // If stock is {}, it means it was just migrated or not set up -> Treat as unlimited
                  const isStockManaged = uniform.stock && Object.keys(uniform.stock).length > 0;

                  // If managed, look up the specific key. If key missing, assume 0 (out of stock).
                  const stockCount = isStockManaged ? (uniform.stock?.[selectedSize] ?? 0) : 999;

                  if (isStockManaged) {
                    if (stockCount === 0) {
                      return <p className="text-red-600 font-medium">Out of Stock</p>;
                    } else if (stockCount < 5) {
                      return <p className="text-orange-600 font-medium">Only {stockCount} left in stock!</p>;
                    } else {
                      return <p className="text-green-600 font-medium">In Stock ({stockCount})</p>;
                    }
                  } else {
                    return <p className="text-green-600 font-medium">In Stock</p>;
                  }
                })()}
              </div>
            )}

            {/* Quantity */}
            <div className="mb-8">
              <h3 className="font-medium mb-3">Quantity</h3>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="p-2 border border-border rounded-sm hover:bg-secondary"
                  disabled={!selectedSize}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center font-medium text-lg">{quantity}</span>
                <button
                  onClick={() => {
                    const isStockManaged = uniform.stock && Object.keys(uniform.stock).length > 0;
                    const stockCount = isStockManaged ? (uniform.stock?.[selectedSize] ?? 0) : 999;

                    if (quantity < stockCount) {
                      setQuantity(quantity + 1);
                    } else {
                      toast({
                        title: "Max Stock Reached",
                        description: `Only ${stockCount} items available.`,
                        variant: "destructive"
                      });
                    }
                  }}
                  className="p-2 border border-border rounded-sm hover:bg-secondary"
                  disabled={!selectedSize}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Add to Cart */}
            <button
              onClick={() => {
                const isStockManaged = uniform.stock && Object.keys(uniform.stock).length > 0;
                const stockCount = isStockManaged ? (uniform.stock?.[selectedSize] ?? 0) : 999;
                if (quantity > stockCount) {
                  toast({
                    title: "Out of Stock",
                    description: `Selected quantity (${quantity}) exceeds available stock (${stockCount}).`,
                    variant: "destructive"
                  });
                  return;
                }
                handleAddToCart();
              }}
              disabled={uniform.stock && Object.keys(uniform.stock).length > 0 && (uniform.stock[selectedSize] ?? 0) === 0}
              className={`w-full md:w-auto px-8 py-4 font-semibold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 border-2 rounded-sm
                ${added
                  ? 'bg-green-600 text-white border-green-600'
                  : (uniform.stock && Object.keys(uniform.stock).length > 0 && (uniform.stock[selectedSize] ?? 0) === 0)
                    ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                    : 'bg-white text-black border-black hover:bg-black hover:text-white cursor-pointer'
                }`}
            >
              {added ? <><Check className="w-5 h-5" /> Added</> : <><ShoppingBag className="w-5 h-5" /> Add to Cart</>}
            </button>

            <div className="grid grid-cols-3 gap-4 mt-8 pt-8 border-t border-border">
              <div className="text-center">
                <Truck className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">School Delivery</p>
              </div>
              <div className="text-center">
                <RefreshCw className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Easy Exchange</p>
              </div>
              <div className="text-center">
                <Shield className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Quality Assured</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
