import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { ProductCard } from '@/components/products/ProductCard';
import { ProductFilters } from '@/components/products/ProductFilters';
import { School, Uniform, SchoolClass, FilterGender, FilterCategory, FilterSize } from '@/types';
import { supabase } from '@/lib/supabase';
import { ChevronLeft, SlidersHorizontal, Grid3X3, Grid2X2, LogIn, UserPlus, User } from 'lucide-react';
import { logError } from '@/lib/errorHandler';
import { useAuth } from '@/contexts/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { SchoolVerificationDialog } from '@/components/schools/SchoolVerificationDialog';

export default function SchoolPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const { user } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [uniforms, setUniforms] = useState<Uniform[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [gridCols, setGridCols] = useState<3 | 4>(4);
  const [isVerified, setIsVerified] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Check verification on load
  useEffect(() => {
    if (schoolId) {
      const verifiedId = sessionStorage.getItem('verified_school');
      if (verifiedId === schoolId) {
        setIsVerified(true);
      }
    }
  }, [schoolId]);

  // Core Selection
  const [selectedClass, setSelectedClass] = useState<string>('');

  // Filters
  const [gender, setGender] = useState<FilterGender>('all');
  const [itemType, setItemType] = useState<FilterCategory>('all');

  useEffect(() => {
    async function fetchSchoolAndClasses() {
      if (!schoolId) return;

      // Fetch school
      const { data: schoolData, error: schoolError } = await supabase
        .from('schools')
        .select('*')
        .eq('id', schoolId)
        .single();

      if (schoolError) logError('FetchSchool', schoolError);
      else setSchool(schoolData);

      // Fetch Classes
      const { data: classesData, error: classesError } = await supabase
        .from('classes')
        .select('grade_name')
        .eq('school_id', schoolId);

      if (classesError) {
        console.error('Error fetching classes:', classesError);
      } else if (classesData) {
        // Use a Set to ensure unique class names
        const uniqueClasses = Array.from(new Set(classesData.map(c => c.grade_name))).sort();
        setClasses(uniqueClasses);

        // Removed auto-selection of first class
      }

      setLoading(false);
    }
    fetchSchoolAndClasses();
  }, [schoolId]);

  // Fetch Uniforms when Class is selected
  useEffect(() => {
    async function fetchUniforms() {
      if (!schoolId) return;
      if (!selectedClass) {
        setUniforms([]);
        return;
      }

      const { data, error } = await supabase
        .from('uniforms')
        .select('*')
        .eq('school_id', schoolId)
        .or(`grade.eq.${selectedClass},grade.eq.All`);

      if (error) {
        logError('FetchUniforms', error);
      } else if (data) {
        // Deduplicate: Prioritize Class-Specific items over 'All' items
        const itemMap = new Map<string, Uniform>();

        data.forEach(item => {
          // Identity key: What makes this item unique logically (ignoring grade/price)
          // normalize keys to handle potential casing issues if DB is messy
          const key = `${item.item_name}-${item.type}-${item.category}`.toLowerCase();

          const existing = itemMap.get(key);

          if (!existing) {
            itemMap.set(key, item);
          } else {
            // If we found the SPECIFIC class item, it always wins over 'All'
            if (item.grade === selectedClass) {
              itemMap.set(key, item);
            }
            // If existing is 'All' and current is 'All', keep (shouldn't happen with unique query)
            // If existing is 'Class' and current is 'All', keep existing.
          }
        });

        setUniforms(Array.from(itemMap.values()));
      }
    }
    fetchUniforms();
  }, [schoolId, selectedClass]);


  const clearFilters = () => {
    setGender('all');
    setItemType('all');
  };

  const filteredUniforms = uniforms.filter(u => {
    if (gender !== 'all' && u.type !== gender) return false;
    // Map filter value (lowercase) to DB value (Capitalized) if needed, 
    // but assuming FilterCategory values are synchronized or we lowercase both.
    // 'shirt' vs 'Shirt'.
    if (itemType !== 'all' && u.item_name.toLowerCase() !== itemType.toLowerCase()) return false;
    // Grade-based Filtering Logic
    // Define Grade Groups
    const lowerGrades = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '1st', '2nd', '3rd', '4th', '5th'];
    const upperGrades = ['6', '7', '8', '9', '10', '11', '12', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

    // Helper to check grade match
    const isLowerGrade = lowerGrades.some(g => selectedClass === g || selectedClass.startsWith(g + ' '));
    const isUpperGrade = upperGrades.some(g => selectedClass === g || selectedClass.startsWith(g + ' '));

    // Filter Logic
    if (isLowerGrade) {
      // Lower grades: No Pants, No Skirts (assuming they wear shorts/pinos/tunics)
      // Requirement: "pants and skirts should not be visible from LKG to 5th class"
      if (
        u.item_name.toLowerCase().includes('pant') ||
        u.item_name.toLowerCase().includes('skirt')
      ) return false;
    }

    if (isUpperGrade) {
      // Upper grades: No Shorts, No Pinos
      // Requirement: "after 6th class it should not be visible in my website"
      if (
        u.item_name.toLowerCase().includes('short') ||
        u.item_name.toLowerCase().includes('pino')
      ) return false;
    }

    return true;
  });

  if (!school && !loading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">School not found</h1>
          <Link to="/" className="text-accent hover:underline">Back to all schools</Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="border-b border-border">
        <div className="container mx-auto px-4 py-6">
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
            <ChevronLeft className="w-4 h-4" />
            All Schools
          </Link>

          {/* School name + Auth buttons on same line */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">{school?.name}</h1>
              <p className="text-muted-foreground mt-1">{school?.area}, Bangalore</p>
            </div>

            {/* Auth buttons */}
            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    {user.user_metadata?.avatar_url ? (
                      <img src={user.user_metadata.avatar_url} alt="avatar" className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-foreground/10 flex items-center justify-center">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <span className="hidden sm:block font-medium">{user.user_metadata?.name || user.email?.split('@')[0]}</span>
                  </div>
                  <Link
                    to="/orders"
                    className="text-sm px-3 py-1.5 border border-border rounded-sm hover:bg-secondary transition-colors"
                  >
                    My Orders
                  </Link>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setAuthModalOpen(true)}
                    className="flex items-center gap-1.5 text-sm px-3 py-1.5 border border-border rounded-sm hover:bg-secondary transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </button>
                  <button
                    onClick={() => setAuthModalOpen(true)}
                    className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-foreground text-background rounded-sm hover:bg-foreground/80 transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Class Selection */}
        {!selectedClass && (
          <div className="max-w-4xl mx-auto">
            <h2 className="text-xl font-semibold mb-6 text-center">Select Your Class</h2>
            {loading ? (
              <div className="text-center">Loading classes...</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {classes.map((clsName) => (
                  <button
                    key={clsName}
                    onClick={() => setSelectedClass(clsName)}
                    className="p-4 bg-secondary hover:bg-foreground hover:text-background transition-colors rounded-sm text-center font-medium border border-border"
                  >
                    {clsName}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Uniforms Display */}
        {selectedClass && (
          <div className="flex gap-8 mt-8">
            <ProductFilters
              gender={gender}
              category={itemType}
              onGenderChange={setGender}
              onCategoryChange={setItemType}
              onClear={clearFilters}
              isOpen={filtersOpen}
              onClose={() => setFiltersOpen(false)}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setSelectedClass('')}
                    className="text-sm text-accent hover:underline"
                  >
                    ← Change Class ({selectedClass})
                  </button>
                  <button
                    onClick={() => setFiltersOpen(true)}
                    className="lg:hidden flex items-center gap-2 px-4 py-2 border border-border"
                  >
                    <SlidersHorizontal className="w-4 h-4" /> Filters
                  </button>
                </div>
                <div className="hidden md:flex items-center gap-2 border border-border">
                  <button onClick={() => setGridCols(3)} className={`p-2 ${gridCols === 3 ? 'bg-secondary' : ''}`}><Grid2X2 className="w-4 h-4" /></button>
                  <button onClick={() => setGridCols(4)} className={`p-2 ${gridCols === 4 ? 'bg-secondary' : ''}`}><Grid3X3 className="w-4 h-4" /></button>
                </div>
              </div>

              {filteredUniforms.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  No uniforms found for Class {selectedClass}.
                </div>
              ) : (
                <div className={`grid grid-cols-2 text-left md:grid-cols-${gridCols} gap-4 md:gap-6`}>
                  {filteredUniforms.map((uniform, idx) => (
                    <ProductCard
                      key={uniform.id}
                      uniform={uniform}
                      school={school!}
                      index={idx}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {school && (
        <SchoolVerificationDialog
          open={!isVerified}
          schoolName={school.name}
          onVerify={async (code) => {
            if (code === school.school_code) {
              sessionStorage.setItem('verified_school', school.id);
              setIsVerified(true);
              return true;
            }
            return false;
          }}
        />
      )}

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
        reason="to view your order history and get faster checkout"
      />
    </Layout>
  );
}
