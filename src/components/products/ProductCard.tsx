import { Link } from 'react-router-dom';
import { Uniform, School } from '@/types';
import { ShoppingBag } from 'lucide-react';

interface ProductCardProps {
  uniform: Uniform;
  school: School;
  index?: number;
}

export function ProductCard({ uniform, school, index = 0 }: ProductCardProps) {
  const getCategoryEmoji = () => {
    switch (uniform.item_name.toLowerCase()) {
      case 'shirt': return '👔';
      case 'pant': return '👖';
      case 'skirt': return '🩱';
      case 'blazer': return '🧥';
      case 'tie': return '👔';
      default: return '👕';
    }
  };

  // Use first colour's image if multi-colour item, else fall back to image_url
  const displayImage = uniform.colors && uniform.colors.length > 0
    ? (uniform.colors.find(c => c.image_url)?.image_url ?? uniform.image_url)
    : uniform.image_url;

  return (
    <Link
      to={`/product/${uniform.id}`}
      className="product-card group fade-in block relative"
      style={{ animationDelay: `${index * 0.05}s` }}
    >
      <div className="relative block overflow-hidden">
        <div className="product-card-image aspect-[3/4] bg-gradient-to-br from-secondary via-muted to-secondary transition-transform duration-500 group-hover:scale-110">
          {displayImage ? (
            <img
              src={displayImage}
              alt={uniform.item_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-6xl opacity-50 transition-transform group-hover:scale-110 duration-500">{getCategoryEmoji()}</span>
            </div>
          )}
        </div>

        {/* Hover overlay */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex items-center justify-center">
          <span className="text-white text-sm font-medium flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" /> View Details
          </span>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="category-badge text-muted-foreground capitalize">{uniform.type}</span>
          <span className="category-badge text-muted-foreground capitalize">{uniform.category}</span>
        </div>

        <h3 className="font-medium text-sm mb-2 line-clamp-2 group-hover:text-accent transition-colors">
          {uniform.item_name}
        </h3>

        <p className="price-display">₹{uniform.price.toLocaleString()}</p>

        {/* Colour swatches — only shown when admin has set colours */}
        {uniform.colors && uniform.colors.length > 0 && (
          <div className="flex items-center gap-1.5 mt-2">
            {uniform.colors.map(c => (
              <span
                key={c.name}
                title={c.name}
                className="w-3.5 h-3.5 rounded-full border border-gray-300 flex-shrink-0 shadow-sm"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            <span className="text-xs text-muted-foreground ml-0.5">
              {uniform.colors.length} colour{uniform.colors.length > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
