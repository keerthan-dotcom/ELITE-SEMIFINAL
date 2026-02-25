import { Link } from 'react-router-dom';
import { School } from '@/types';
import { MapPin, ChevronRight } from 'lucide-react';

interface SchoolCardProps {
  school: School;
  index?: number;
  onClick: (school: School) => void;
}

export function SchoolCard({ school, index = 0, onClick }: SchoolCardProps) {
  return (
    <div
      onClick={() => onClick(school)}
      className="school-card group block fade-in cursor-pointer"
      style={{ animationDelay: `${index * 0.05}s` }}
    >
      <div className="aspect-[4/3] bg-gradient-to-br from-secondary to-muted flex items-center justify-center relative overflow-hidden p-4">
        {school.logo_url ? (
          <img
            src={school.logo_url}
            alt={`${school.name} logo`}
            className="w-full h-full object-contain max-w-[140px] max-h-[140px]"
          />
        ) : (
          <div className="w-24 h-24 bg-foreground/10 rounded-full flex items-center justify-center">
            <span className="text-4xl font-bold text-foreground/30">
              {school.name.charAt(0)}
            </span>
          </div>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/5 transition-colors duration-300" />
      </div>

      <div className="p-4">
        <h3 className="font-semibold text-base mb-1 group-hover:text-accent transition-colors">
          {school.name}
        </h3>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="w-3 h-3" />
          <span>{school.area}</span>
        </div>

        <div className="flex items-center gap-1 mt-3 text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <span>Enter Shop</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}
