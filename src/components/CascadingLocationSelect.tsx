import {
  PROVINCES,
  formatDistrictLabel,
  formatProvinceLabel,
  formatWardLabel,
  getDistricts,
  getPalikas,
  getWardsForPalika,
} from '../data/nepalAdminData';

interface CascadingLocationSelectProps {
  idPrefix: string;
  province: string;
  district: string;
  palika: string;
  ward?: string;
  showWard?: boolean;
  onChange: (next: {
    province: string;
    district: string;
    palika: string;
    ward?: string;
  }) => void;
  layout?: 'grid-2-1' | 'grid-2-2' | 'grid-3' | 'grid-4' | 'stacked';
  required?: boolean;
  wardRequired?: boolean;
  locked?: boolean;
  lockParentOnly?: boolean;
  excludePalika?: string;
  labels?: {
    province?: string;
    district?: string;
    palika?: string;
    ward?: string;
  };
  placeholders?: {
    province?: string;
    district?: string;
    palika?: string;
    ward?: string;
  };
}

export function CascadingLocationSelect({
  idPrefix,
  province,
  district,
  palika,
  ward = '',
  showWard = false,
  onChange,
  layout = 'grid-2-1',
  required = false,
  wardRequired = false,
  locked = false,
  lockParentOnly = false,
  excludePalika = '',
  labels = {},
  placeholders = {},
}: CascadingLocationSelectProps) {
  const districts = getDistricts(province);
  const palikas = getPalikas(province, district, excludePalika);
  const wards = showWard ? getWardsForPalika(palika, district) : [];

  const provDisabled = locked || lockParentOnly;
  const distDisabled = locked || lockParentOnly || !province;
  const palikaDisabled = locked || !province || !district;
  const wardDisabled = locked || !province || !district || !palika;

  const provLabel = labels.province ?? 'प्रदेश (Province)';
  const distLabel = labels.district ?? 'जिल्ला (District)';
  const palikaLabel = labels.palika ?? 'पालिका (Palika)';
  const wardLabel = labels.ward ?? 'वडा नं. (Ward)';

  const provPlaceholder = placeholders.province ?? 'प्रदेश छान्नुहोस्';
  const distPlaceholder = placeholders.district ?? 'जिल्ला छान्नुहोस्';
  const palikaPlaceholder = placeholders.palika ?? 'पालिका छान्नुहोस्';
  const wardPlaceholder = placeholders.ward ?? 'वडा छान्नुहोस्';

  const selectClass =
    'portal-select w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors focus:border-[#1e3a8a] focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/15 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed';

  const wrapperClass =
    layout === 'grid-4'
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
      : layout === 'grid-3'
      ? 'grid grid-cols-1 sm:grid-cols-3 gap-3'
      : layout === 'stacked'
      ? 'flex flex-col gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  return (
    <div className={wrapperClass}>
      <div>
        <label
          htmlFor={`${idPrefix}-prov`}
          className="block text-xs font-semibold text-slate-600 mb-1"
        >
          {provLabel} {required && <span className="text-[#c8102e]">*</span>}
        </label>
        <select
          id={`${idPrefix}-prov`}
          value={province}
          disabled={provDisabled}
          required={required}
          onChange={(e) =>
            onChange({
              province: e.target.value,
              district: '',
              palika: '',
              ward: '',
            })
          }
          className={selectClass}
        >
          <option value="">{provPlaceholder}</option>
          {PROVINCES.map((prov) => (
            <option key={prov} value={prov}>
              {formatProvinceLabel(prov)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-dist`}
          className="block text-xs font-semibold text-slate-600 mb-1"
        >
          {distLabel} {required && <span className="text-[#c8102e]">*</span>}
        </label>
        <select
          id={`${idPrefix}-dist`}
          value={district}
          disabled={distDisabled}
          required={required}
          onChange={(e) =>
            onChange({
              province,
              district: e.target.value,
              palika: '',
              ward: '',
            })
          }
          className={selectClass}
        >
          <option value="">{distPlaceholder}</option>
          {districts.map((dist) => (
            <option key={dist} value={dist}>
              {formatDistrictLabel(dist)}
            </option>
          ))}
        </select>
      </div>

      <div className={layout === 'grid-2-1' && !showWard ? 'sm:col-span-2' : ''}>
        <label
          htmlFor={`${idPrefix}-palika`}
          className="block text-xs font-semibold text-slate-600 mb-1"
        >
          {palikaLabel} {required && <span className="text-[#c8102e]">*</span>}
        </label>
        <select
          id={`${idPrefix}-palika`}
          value={palika}
          disabled={palikaDisabled}
          required={required}
          onChange={(e) =>
            onChange({
              province,
              district,
              palika: e.target.value,
              ward: '',
            })
          }
          className={selectClass}
        >
          <option value="">{palikaPlaceholder}</option>
          {palikas.map((pal) => (
            <option key={pal} value={pal}>
              {pal}
            </option>
          ))}
        </select>
      </div>

      {showWard && (
        <div>
          <label
            htmlFor={`${idPrefix}-ward`}
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            {wardLabel} {wardRequired && <span className="text-[#c8102e]">*</span>}
          </label>
          <select
            id={`${idPrefix}-ward`}
            value={ward}
            disabled={wardDisabled}
            required={wardRequired}
            onChange={(e) =>
              onChange({
                province,
                district,
                palika,
                ward: e.target.value,
              })
            }
            className={selectClass}
          >
            <option value="">{wardPlaceholder}</option>
            {wards.map((w) => (
              <option key={w} value={w}>
                {formatWardLabel(w)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
