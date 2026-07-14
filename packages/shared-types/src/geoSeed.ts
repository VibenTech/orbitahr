// Canonical Country/City reference data seeded into every tenant DB, used to
// back dropdowns (e.g. Employee home address). Consumed by
// services/tenant-api/src/utils/seed.ts (dev/demo seeding) and mirrored by
// the SQL INSERTs in packages/prisma-tenant/migrations — keep in sync.
//
// This is a curated catalog (ISO 3166-1 countries, a handful of major cities
// per country), not a claim of exhaustive global city coverage.

export interface CountrySeed {
  code: string;
  name: string;
  /** ITU-T E.164 calling code, e.g. "+92" for Pakistan. */
  phoneCode: string;
}

export interface CitySeed {
  name: string;
  countryCode: string;
}

export const COUNTRY_SEED: CountrySeed[] = [
  { code: 'AF', name: 'Afghanistan', phoneCode: '+93' }, { code: 'AL', name: 'Albania', phoneCode: '+355' }, { code: 'DZ', name: 'Algeria', phoneCode: '+213' },
  { code: 'AD', name: 'Andorra', phoneCode: '+376' }, { code: 'AO', name: 'Angola', phoneCode: '+244' }, { code: 'AG', name: 'Antigua and Barbuda', phoneCode: '+1268' },
  { code: 'AR', name: 'Argentina', phoneCode: '+54' }, { code: 'AM', name: 'Armenia', phoneCode: '+374' }, { code: 'AU', name: 'Australia', phoneCode: '+61' },
  { code: 'AT', name: 'Austria', phoneCode: '+43' }, { code: 'AZ', name: 'Azerbaijan', phoneCode: '+994' }, { code: 'BS', name: 'Bahamas', phoneCode: '+1242' },
  { code: 'BH', name: 'Bahrain', phoneCode: '+973' }, { code: 'BD', name: 'Bangladesh', phoneCode: '+880' }, { code: 'BB', name: 'Barbados', phoneCode: '+1246' },
  { code: 'BY', name: 'Belarus', phoneCode: '+375' }, { code: 'BE', name: 'Belgium', phoneCode: '+32' }, { code: 'BZ', name: 'Belize', phoneCode: '+501' },
  { code: 'BJ', name: 'Benin', phoneCode: '+229' }, { code: 'BT', name: 'Bhutan', phoneCode: '+975' }, { code: 'BO', name: 'Bolivia', phoneCode: '+591' },
  { code: 'BA', name: 'Bosnia and Herzegovina', phoneCode: '+387' }, { code: 'BW', name: 'Botswana', phoneCode: '+267' }, { code: 'BR', name: 'Brazil', phoneCode: '+55' },
  { code: 'BN', name: 'Brunei', phoneCode: '+673' }, { code: 'BG', name: 'Bulgaria', phoneCode: '+359' }, { code: 'BF', name: 'Burkina Faso', phoneCode: '+226' },
  { code: 'BI', name: 'Burundi', phoneCode: '+257' }, { code: 'KH', name: 'Cambodia', phoneCode: '+855' }, { code: 'CM', name: 'Cameroon', phoneCode: '+237' },
  { code: 'CA', name: 'Canada', phoneCode: '+1' }, { code: 'CV', name: 'Cape Verde', phoneCode: '+238' }, { code: 'CF', name: 'Central African Republic', phoneCode: '+236' },
  { code: 'TD', name: 'Chad', phoneCode: '+235' }, { code: 'CL', name: 'Chile', phoneCode: '+56' }, { code: 'CN', name: 'China', phoneCode: '+86' },
  { code: 'CO', name: 'Colombia', phoneCode: '+57' }, { code: 'KM', name: 'Comoros', phoneCode: '+269' }, { code: 'CG', name: 'Congo', phoneCode: '+242' },
  { code: 'CD', name: 'Congo (DRC)', phoneCode: '+243' }, { code: 'CR', name: 'Costa Rica', phoneCode: '+506' }, { code: 'HR', name: 'Croatia', phoneCode: '+385' },
  { code: 'CU', name: 'Cuba', phoneCode: '+53' }, { code: 'CY', name: 'Cyprus', phoneCode: '+357' }, { code: 'CZ', name: 'Czech Republic', phoneCode: '+420' },
  { code: 'DK', name: 'Denmark', phoneCode: '+45' }, { code: 'DJ', name: 'Djibouti', phoneCode: '+253' }, { code: 'DM', name: 'Dominica', phoneCode: '+1767' },
  { code: 'DO', name: 'Dominican Republic', phoneCode: '+1809' }, { code: 'EC', name: 'Ecuador', phoneCode: '+593' }, { code: 'EG', name: 'Egypt', phoneCode: '+20' },
  { code: 'SV', name: 'El Salvador', phoneCode: '+503' }, { code: 'GQ', name: 'Equatorial Guinea', phoneCode: '+240' }, { code: 'ER', name: 'Eritrea', phoneCode: '+291' },
  { code: 'EE', name: 'Estonia', phoneCode: '+372' }, { code: 'SZ', name: 'Eswatini', phoneCode: '+268' }, { code: 'ET', name: 'Ethiopia', phoneCode: '+251' },
  { code: 'FJ', name: 'Fiji', phoneCode: '+679' }, { code: 'FI', name: 'Finland', phoneCode: '+358' }, { code: 'FR', name: 'France', phoneCode: '+33' },
  { code: 'GA', name: 'Gabon', phoneCode: '+241' }, { code: 'GM', name: 'Gambia', phoneCode: '+220' }, { code: 'GE', name: 'Georgia', phoneCode: '+995' },
  { code: 'DE', name: 'Germany', phoneCode: '+49' }, { code: 'GH', name: 'Ghana', phoneCode: '+233' }, { code: 'GR', name: 'Greece', phoneCode: '+30' },
  { code: 'GD', name: 'Grenada', phoneCode: '+1473' }, { code: 'GT', name: 'Guatemala', phoneCode: '+502' }, { code: 'GN', name: 'Guinea', phoneCode: '+224' },
  { code: 'GW', name: 'Guinea-Bissau', phoneCode: '+245' }, { code: 'GY', name: 'Guyana', phoneCode: '+592' }, { code: 'HT', name: 'Haiti', phoneCode: '+509' },
  { code: 'HN', name: 'Honduras', phoneCode: '+504' }, { code: 'HK', name: 'Hong Kong', phoneCode: '+852' }, { code: 'HU', name: 'Hungary', phoneCode: '+36' },
  { code: 'IS', name: 'Iceland', phoneCode: '+354' }, { code: 'IN', name: 'India', phoneCode: '+91' }, { code: 'ID', name: 'Indonesia', phoneCode: '+62' },
  { code: 'IR', name: 'Iran', phoneCode: '+98' }, { code: 'IQ', name: 'Iraq', phoneCode: '+964' }, { code: 'IE', name: 'Ireland', phoneCode: '+353' },
  { code: 'IL', name: 'Israel', phoneCode: '+972' }, { code: 'IT', name: 'Italy', phoneCode: '+39' }, { code: 'JM', name: 'Jamaica', phoneCode: '+1876' },
  { code: 'JP', name: 'Japan', phoneCode: '+81' }, { code: 'JO', name: 'Jordan', phoneCode: '+962' }, { code: 'KZ', name: 'Kazakhstan', phoneCode: '+7' },
  { code: 'KE', name: 'Kenya', phoneCode: '+254' }, { code: 'KI', name: 'Kiribati', phoneCode: '+686' }, { code: 'KW', name: 'Kuwait', phoneCode: '+965' },
  { code: 'KG', name: 'Kyrgyzstan', phoneCode: '+996' }, { code: 'LA', name: 'Laos', phoneCode: '+856' }, { code: 'LV', name: 'Latvia', phoneCode: '+371' },
  { code: 'LB', name: 'Lebanon', phoneCode: '+961' }, { code: 'LS', name: 'Lesotho', phoneCode: '+266' }, { code: 'LR', name: 'Liberia', phoneCode: '+231' },
  { code: 'LY', name: 'Libya', phoneCode: '+218' }, { code: 'LI', name: 'Liechtenstein', phoneCode: '+423' }, { code: 'LT', name: 'Lithuania', phoneCode: '+370' },
  { code: 'LU', name: 'Luxembourg', phoneCode: '+352' }, { code: 'MO', name: 'Macau', phoneCode: '+853' }, { code: 'MG', name: 'Madagascar', phoneCode: '+261' },
  { code: 'MW', name: 'Malawi', phoneCode: '+265' }, { code: 'MY', name: 'Malaysia', phoneCode: '+60' }, { code: 'MV', name: 'Maldives', phoneCode: '+960' },
  { code: 'ML', name: 'Mali', phoneCode: '+223' }, { code: 'MT', name: 'Malta', phoneCode: '+356' }, { code: 'MR', name: 'Mauritania', phoneCode: '+222' },
  { code: 'MU', name: 'Mauritius', phoneCode: '+230' }, { code: 'MX', name: 'Mexico', phoneCode: '+52' }, { code: 'MD', name: 'Moldova', phoneCode: '+373' },
  { code: 'MC', name: 'Monaco', phoneCode: '+377' }, { code: 'MN', name: 'Mongolia', phoneCode: '+976' }, { code: 'ME', name: 'Montenegro', phoneCode: '+382' },
  { code: 'MA', name: 'Morocco', phoneCode: '+212' }, { code: 'MZ', name: 'Mozambique', phoneCode: '+258' }, { code: 'MM', name: 'Myanmar', phoneCode: '+95' },
  { code: 'NA', name: 'Namibia', phoneCode: '+264' }, { code: 'NR', name: 'Nauru', phoneCode: '+674' }, { code: 'NP', name: 'Nepal', phoneCode: '+977' },
  { code: 'NL', name: 'Netherlands', phoneCode: '+31' }, { code: 'NZ', name: 'New Zealand', phoneCode: '+64' }, { code: 'NI', name: 'Nicaragua', phoneCode: '+505' },
  { code: 'NE', name: 'Niger', phoneCode: '+227' }, { code: 'NG', name: 'Nigeria', phoneCode: '+234' }, { code: 'MK', name: 'North Macedonia', phoneCode: '+389' },
  { code: 'NO', name: 'Norway', phoneCode: '+47' }, { code: 'OM', name: 'Oman', phoneCode: '+968' }, { code: 'PK', name: 'Pakistan', phoneCode: '+92' },
  { code: 'PW', name: 'Palau', phoneCode: '+680' }, { code: 'PA', name: 'Panama', phoneCode: '+507' }, { code: 'PG', name: 'Papua New Guinea', phoneCode: '+675' },
  { code: 'PY', name: 'Paraguay', phoneCode: '+595' }, { code: 'PE', name: 'Peru', phoneCode: '+51' }, { code: 'PH', name: 'Philippines', phoneCode: '+63' },
  { code: 'PL', name: 'Poland', phoneCode: '+48' }, { code: 'PT', name: 'Portugal', phoneCode: '+351' }, { code: 'QA', name: 'Qatar', phoneCode: '+974' },
  { code: 'RO', name: 'Romania', phoneCode: '+40' }, { code: 'RU', name: 'Russia', phoneCode: '+7' }, { code: 'RW', name: 'Rwanda', phoneCode: '+250' },
  { code: 'KN', name: 'Saint Kitts and Nevis', phoneCode: '+1869' }, { code: 'LC', name: 'Saint Lucia', phoneCode: '+1758' },
  { code: 'VC', name: 'Saint Vincent and the Grenadines', phoneCode: '+1784' }, { code: 'WS', name: 'Samoa', phoneCode: '+685' },
  { code: 'SM', name: 'San Marino', phoneCode: '+378' }, { code: 'ST', name: 'Sao Tome and Principe', phoneCode: '+239' },
  { code: 'SA', name: 'Saudi Arabia', phoneCode: '+966' }, { code: 'SN', name: 'Senegal', phoneCode: '+221' }, { code: 'RS', name: 'Serbia', phoneCode: '+381' },
  { code: 'SC', name: 'Seychelles', phoneCode: '+248' }, { code: 'SL', name: 'Sierra Leone', phoneCode: '+232' }, { code: 'SG', name: 'Singapore', phoneCode: '+65' },
  { code: 'SK', name: 'Slovakia', phoneCode: '+421' }, { code: 'SI', name: 'Slovenia', phoneCode: '+386' }, { code: 'SB', name: 'Solomon Islands', phoneCode: '+677' },
  { code: 'SO', name: 'Somalia', phoneCode: '+252' }, { code: 'ZA', name: 'South Africa', phoneCode: '+27' }, { code: 'KR', name: 'South Korea', phoneCode: '+82' },
  { code: 'SS', name: 'South Sudan', phoneCode: '+211' }, { code: 'ES', name: 'Spain', phoneCode: '+34' }, { code: 'LK', name: 'Sri Lanka', phoneCode: '+94' },
  { code: 'SD', name: 'Sudan', phoneCode: '+249' }, { code: 'SR', name: 'Suriname', phoneCode: '+597' }, { code: 'SE', name: 'Sweden', phoneCode: '+46' },
  { code: 'CH', name: 'Switzerland', phoneCode: '+41' }, { code: 'SY', name: 'Syria', phoneCode: '+963' }, { code: 'TW', name: 'Taiwan', phoneCode: '+886' },
  { code: 'TJ', name: 'Tajikistan', phoneCode: '+992' }, { code: 'TZ', name: 'Tanzania', phoneCode: '+255' }, { code: 'TH', name: 'Thailand', phoneCode: '+66' },
  { code: 'TL', name: 'Timor-Leste', phoneCode: '+670' }, { code: 'TG', name: 'Togo', phoneCode: '+228' }, { code: 'TO', name: 'Tonga', phoneCode: '+676' },
  { code: 'TT', name: 'Trinidad and Tobago', phoneCode: '+1868' }, { code: 'TN', name: 'Tunisia', phoneCode: '+216' }, { code: 'TR', name: 'Turkey', phoneCode: '+90' },
  { code: 'TM', name: 'Turkmenistan', phoneCode: '+993' }, { code: 'TV', name: 'Tuvalu', phoneCode: '+688' }, { code: 'UG', name: 'Uganda', phoneCode: '+256' },
  { code: 'UA', name: 'Ukraine', phoneCode: '+380' }, { code: 'AE', name: 'United Arab Emirates', phoneCode: '+971' },
  { code: 'GB', name: 'United Kingdom', phoneCode: '+44' }, { code: 'US', name: 'United States', phoneCode: '+1' }, { code: 'UY', name: 'Uruguay', phoneCode: '+598' },
  { code: 'UZ', name: 'Uzbekistan', phoneCode: '+998' }, { code: 'VU', name: 'Vanuatu', phoneCode: '+678' }, { code: 'VA', name: 'Vatican City', phoneCode: '+379' },
  { code: 'VE', name: 'Venezuela', phoneCode: '+58' }, { code: 'VN', name: 'Vietnam', phoneCode: '+84' }, { code: 'YE', name: 'Yemen', phoneCode: '+967' },
  { code: 'ZM', name: 'Zambia', phoneCode: '+260' }, { code: 'ZW', name: 'Zimbabwe', phoneCode: '+263' },
];

export const CITY_SEED: CitySeed[] = [
  // United States
  { name: 'New York', countryCode: 'US' }, { name: 'San Francisco', countryCode: 'US' },
  { name: 'Los Angeles', countryCode: 'US' }, { name: 'Chicago', countryCode: 'US' },
  { name: 'Austin', countryCode: 'US' }, { name: 'Seattle', countryCode: 'US' },
  { name: 'Boston', countryCode: 'US' }, { name: 'Washington, D.C.', countryCode: 'US' },
  { name: 'Miami', countryCode: 'US' }, { name: 'Denver', countryCode: 'US' },
  // United Kingdom
  { name: 'London', countryCode: 'GB' }, { name: 'Manchester', countryCode: 'GB' },
  { name: 'Birmingham', countryCode: 'GB' }, { name: 'Edinburgh', countryCode: 'GB' },
  { name: 'Glasgow', countryCode: 'GB' },
  // Canada
  { name: 'Toronto', countryCode: 'CA' }, { name: 'Vancouver', countryCode: 'CA' },
  { name: 'Montreal', countryCode: 'CA' }, { name: 'Calgary', countryCode: 'CA' }, { name: 'Ottawa', countryCode: 'CA' },
  // Pakistan
  { name: 'Karachi', countryCode: 'PK' }, { name: 'Lahore', countryCode: 'PK' },
  { name: 'Islamabad', countryCode: 'PK' }, { name: 'Rawalpindi', countryCode: 'PK' }, { name: 'Faisalabad', countryCode: 'PK' },
  // India
  { name: 'Mumbai', countryCode: 'IN' }, { name: 'Delhi', countryCode: 'IN' },
  { name: 'Bengaluru', countryCode: 'IN' }, { name: 'Hyderabad', countryCode: 'IN' },
  { name: 'Chennai', countryCode: 'IN' }, { name: 'Pune', countryCode: 'IN' },
  // United Arab Emirates
  { name: 'Dubai', countryCode: 'AE' }, { name: 'Abu Dhabi', countryCode: 'AE' }, { name: 'Sharjah', countryCode: 'AE' },
  // Saudi Arabia
  { name: 'Riyadh', countryCode: 'SA' }, { name: 'Jeddah', countryCode: 'SA' }, { name: 'Dammam', countryCode: 'SA' },
  // Germany
  { name: 'Berlin', countryCode: 'DE' }, { name: 'Munich', countryCode: 'DE' },
  { name: 'Frankfurt', countryCode: 'DE' }, { name: 'Hamburg', countryCode: 'DE' },
  // France
  { name: 'Paris', countryCode: 'FR' }, { name: 'Lyon', countryCode: 'FR' }, { name: 'Marseille', countryCode: 'FR' },
  // Spain
  { name: 'Madrid', countryCode: 'ES' }, { name: 'Barcelona', countryCode: 'ES' }, { name: 'Valencia', countryCode: 'ES' },
  // Italy
  { name: 'Rome', countryCode: 'IT' }, { name: 'Milan', countryCode: 'IT' }, { name: 'Naples', countryCode: 'IT' },
  // Netherlands
  { name: 'Amsterdam', countryCode: 'NL' }, { name: 'Rotterdam', countryCode: 'NL' }, { name: 'The Hague', countryCode: 'NL' },
  // Switzerland
  { name: 'Zurich', countryCode: 'CH' }, { name: 'Geneva', countryCode: 'CH' }, { name: 'Bern', countryCode: 'CH' },
  // Sweden / Norway / Denmark / Finland
  { name: 'Stockholm', countryCode: 'SE' }, { name: 'Gothenburg', countryCode: 'SE' },
  { name: 'Oslo', countryCode: 'NO' }, { name: 'Bergen', countryCode: 'NO' },
  { name: 'Copenhagen', countryCode: 'DK' }, { name: 'Aarhus', countryCode: 'DK' },
  { name: 'Helsinki', countryCode: 'FI' },
  // Poland / Czechia / Austria / Ireland
  { name: 'Warsaw', countryCode: 'PL' }, { name: 'Krakow', countryCode: 'PL' },
  { name: 'Prague', countryCode: 'CZ' }, { name: 'Vienna', countryCode: 'AT' },
  { name: 'Dublin', countryCode: 'IE' }, { name: 'Cork', countryCode: 'IE' },
  // Portugal / Greece / Turkey
  { name: 'Lisbon', countryCode: 'PT' }, { name: 'Porto', countryCode: 'PT' },
  { name: 'Athens', countryCode: 'GR' }, { name: 'Istanbul', countryCode: 'TR' }, { name: 'Ankara', countryCode: 'TR' },
  // China / Japan / South Korea / Taiwan / Hong Kong
  { name: 'Shanghai', countryCode: 'CN' }, { name: 'Beijing', countryCode: 'CN' },
  { name: 'Shenzhen', countryCode: 'CN' }, { name: 'Guangzhou', countryCode: 'CN' },
  { name: 'Tokyo', countryCode: 'JP' }, { name: 'Osaka', countryCode: 'JP' }, { name: 'Yokohama', countryCode: 'JP' },
  { name: 'Seoul', countryCode: 'KR' }, { name: 'Busan', countryCode: 'KR' },
  { name: 'Taipei', countryCode: 'TW' }, { name: 'Hong Kong', countryCode: 'HK' },
  // Singapore / Malaysia / Indonesia / Thailand / Vietnam / Philippines
  { name: 'Singapore', countryCode: 'SG' },
  { name: 'Kuala Lumpur', countryCode: 'MY' }, { name: 'Penang', countryCode: 'MY' },
  { name: 'Jakarta', countryCode: 'ID' }, { name: 'Surabaya', countryCode: 'ID' },
  { name: 'Bangkok', countryCode: 'TH' }, { name: 'Chiang Mai', countryCode: 'TH' },
  { name: 'Ho Chi Minh City', countryCode: 'VN' }, { name: 'Hanoi', countryCode: 'VN' },
  { name: 'Manila', countryCode: 'PH' }, { name: 'Cebu City', countryCode: 'PH' },
  // Bangladesh / Sri Lanka / Nepal
  { name: 'Dhaka', countryCode: 'BD' }, { name: 'Chittagong', countryCode: 'BD' },
  { name: 'Colombo', countryCode: 'LK' }, { name: 'Kathmandu', countryCode: 'NP' },
  // Australia / New Zealand
  { name: 'Sydney', countryCode: 'AU' }, { name: 'Melbourne', countryCode: 'AU' },
  { name: 'Brisbane', countryCode: 'AU' }, { name: 'Perth', countryCode: 'AU' },
  { name: 'Auckland', countryCode: 'NZ' }, { name: 'Wellington', countryCode: 'NZ' },
  // Egypt / Morocco / Nigeria / Kenya / South Africa / Ghana
  { name: 'Cairo', countryCode: 'EG' }, { name: 'Alexandria', countryCode: 'EG' },
  { name: 'Casablanca', countryCode: 'MA' }, { name: 'Rabat', countryCode: 'MA' },
  { name: 'Lagos', countryCode: 'NG' }, { name: 'Abuja', countryCode: 'NG' },
  { name: 'Nairobi', countryCode: 'KE' }, { name: 'Mombasa', countryCode: 'KE' },
  { name: 'Johannesburg', countryCode: 'ZA' }, { name: 'Cape Town', countryCode: 'ZA' }, { name: 'Durban', countryCode: 'ZA' },
  { name: 'Accra', countryCode: 'GH' },
  // Brazil / Mexico / Argentina / Colombia / Chile / Peru
  { name: 'Sao Paulo', countryCode: 'BR' }, { name: 'Rio de Janeiro', countryCode: 'BR' }, { name: 'Brasilia', countryCode: 'BR' },
  { name: 'Mexico City', countryCode: 'MX' }, { name: 'Guadalajara', countryCode: 'MX' }, { name: 'Monterrey', countryCode: 'MX' },
  { name: 'Buenos Aires', countryCode: 'AR' }, { name: 'Cordoba', countryCode: 'AR' },
  { name: 'Bogota', countryCode: 'CO' }, { name: 'Medellin', countryCode: 'CO' },
  { name: 'Santiago', countryCode: 'CL' }, { name: 'Lima', countryCode: 'PE' },
  // Israel / Jordan / Lebanon / Qatar / Kuwait / Bahrain / Oman
  { name: 'Tel Aviv', countryCode: 'IL' }, { name: 'Jerusalem', countryCode: 'IL' },
  { name: 'Amman', countryCode: 'JO' }, { name: 'Beirut', countryCode: 'LB' },
  { name: 'Doha', countryCode: 'QA' }, { name: 'Kuwait City', countryCode: 'KW' },
  { name: 'Manama', countryCode: 'BH' }, { name: 'Muscat', countryCode: 'OM' },
  // Russia / Ukraine / Kazakhstan
  { name: 'Moscow', countryCode: 'RU' }, { name: 'Saint Petersburg', countryCode: 'RU' },
  { name: 'Kyiv', countryCode: 'UA' }, { name: 'Almaty', countryCode: 'KZ' }, { name: 'Astana', countryCode: 'KZ' },
  // Remaining countries — capital city fallback so every country has at least one city.
  { name: 'Kabul', countryCode: 'AF' }, { name: 'Tirana', countryCode: 'AL' }, { name: 'Algiers', countryCode: 'DZ' },
  { name: 'Andorra la Vella', countryCode: 'AD' }, { name: 'Luanda', countryCode: 'AO' },
  { name: "St. John's", countryCode: 'AG' }, { name: 'Yerevan', countryCode: 'AM' },
  { name: 'Baku', countryCode: 'AZ' }, { name: 'Nassau', countryCode: 'BS' },
  { name: 'Bridgetown', countryCode: 'BB' }, { name: 'Minsk', countryCode: 'BY' },
  { name: 'Brussels', countryCode: 'BE' }, { name: 'Belmopan', countryCode: 'BZ' },
  { name: 'Porto-Novo', countryCode: 'BJ' }, { name: 'Thimphu', countryCode: 'BT' },
  { name: 'La Paz', countryCode: 'BO' }, { name: 'Sarajevo', countryCode: 'BA' },
  { name: 'Gaborone', countryCode: 'BW' }, { name: 'Bandar Seri Begawan', countryCode: 'BN' },
  { name: 'Sofia', countryCode: 'BG' }, { name: 'Ouagadougou', countryCode: 'BF' },
  { name: 'Gitega', countryCode: 'BI' }, { name: 'Phnom Penh', countryCode: 'KH' },
  { name: 'Yaounde', countryCode: 'CM' }, { name: 'Praia', countryCode: 'CV' },
  { name: 'Bangui', countryCode: 'CF' }, { name: "N'Djamena", countryCode: 'TD' },
  { name: 'Moroni', countryCode: 'KM' }, { name: 'Brazzaville', countryCode: 'CG' },
  { name: 'Kinshasa', countryCode: 'CD' }, { name: 'San Jose', countryCode: 'CR' },
  { name: 'Zagreb', countryCode: 'HR' }, { name: 'Havana', countryCode: 'CU' },
  { name: 'Nicosia', countryCode: 'CY' },
  { name: 'Djibouti City', countryCode: 'DJ' }, { name: 'Roseau', countryCode: 'DM' },
  { name: 'Santo Domingo', countryCode: 'DO' }, { name: 'Quito', countryCode: 'EC' },
  { name: 'San Salvador', countryCode: 'SV' }, { name: 'Malabo', countryCode: 'GQ' },
  { name: 'Asmara', countryCode: 'ER' }, { name: 'Tallinn', countryCode: 'EE' },
  { name: 'Mbabane', countryCode: 'SZ' }, { name: 'Addis Ababa', countryCode: 'ET' },
  { name: 'Suva', countryCode: 'FJ' }, { name: 'Libreville', countryCode: 'GA' },
  { name: 'Banjul', countryCode: 'GM' }, { name: 'Tbilisi', countryCode: 'GE' },
  { name: "St. George's", countryCode: 'GD' },
  { name: 'Guatemala City', countryCode: 'GT' }, { name: 'Conakry', countryCode: 'GN' },
  { name: 'Bissau', countryCode: 'GW' }, { name: 'Georgetown', countryCode: 'GY' },
  { name: 'Port-au-Prince', countryCode: 'HT' }, { name: 'Tegucigalpa', countryCode: 'HN' },
  { name: 'Budapest', countryCode: 'HU' }, { name: 'Reykjavik', countryCode: 'IS' },
  { name: 'Tehran', countryCode: 'IR' }, { name: 'Baghdad', countryCode: 'IQ' },
  { name: 'Kingston', countryCode: 'JM' }, { name: 'Bishkek', countryCode: 'KG' },
  { name: 'Vientiane', countryCode: 'LA' }, { name: 'Riga', countryCode: 'LV' },
  { name: 'Maseru', countryCode: 'LS' }, { name: 'Monrovia', countryCode: 'LR' },
  { name: 'Tripoli', countryCode: 'LY' }, { name: 'Vaduz', countryCode: 'LI' },
  { name: 'Vilnius', countryCode: 'LT' }, { name: 'Luxembourg City', countryCode: 'LU' },
  { name: 'Macau', countryCode: 'MO' }, { name: 'Antananarivo', countryCode: 'MG' },
  { name: 'Lilongwe', countryCode: 'MW' }, { name: 'Male', countryCode: 'MV' },
  { name: 'Bamako', countryCode: 'ML' }, { name: 'Valletta', countryCode: 'MT' },
  { name: 'Nouakchott', countryCode: 'MR' }, { name: 'Port Louis', countryCode: 'MU' },
  { name: 'Chisinau', countryCode: 'MD' }, { name: 'Monaco', countryCode: 'MC' },
  { name: 'Ulaanbaatar', countryCode: 'MN' }, { name: 'Podgorica', countryCode: 'ME' },
  { name: 'Maputo', countryCode: 'MZ' }, { name: 'Yangon', countryCode: 'MM' },
  { name: 'Windhoek', countryCode: 'NA' }, { name: 'Managua', countryCode: 'NI' },
  { name: 'Niamey', countryCode: 'NE' }, { name: 'Skopje', countryCode: 'MK' },
  { name: 'Panama City', countryCode: 'PA' }, { name: 'Port Moresby', countryCode: 'PG' },
  { name: 'Asuncion', countryCode: 'PY' }, { name: 'Bucharest', countryCode: 'RO' },
  { name: 'Kigali', countryCode: 'RW' }, { name: 'Apia', countryCode: 'WS' },
  { name: 'San Marino', countryCode: 'SM' }, { name: 'Sao Tome', countryCode: 'ST' },
  { name: 'Dakar', countryCode: 'SN' }, { name: 'Belgrade', countryCode: 'RS' },
  { name: 'Victoria', countryCode: 'SC' }, { name: 'Freetown', countryCode: 'SL' },
  { name: 'Bratislava', countryCode: 'SK' }, { name: 'Ljubljana', countryCode: 'SI' },
  { name: 'Honiara', countryCode: 'SB' }, { name: 'Mogadishu', countryCode: 'SO' },
  { name: 'Juba', countryCode: 'SS' }, { name: 'Khartoum', countryCode: 'SD' },
  { name: 'Paramaribo', countryCode: 'SR' }, { name: 'Damascus', countryCode: 'SY' },
  { name: 'Dushanbe', countryCode: 'TJ' }, { name: 'Dar es Salaam', countryCode: 'TZ' },
  { name: 'Dodoma', countryCode: 'TZ' }, { name: 'Dili', countryCode: 'TL' },
  { name: 'Lome', countryCode: 'TG' }, { name: "Nuku'alofa", countryCode: 'TO' },
  { name: 'Port of Spain', countryCode: 'TT' }, { name: 'Tunis', countryCode: 'TN' },
  { name: 'Ashgabat', countryCode: 'TM' }, { name: 'Kampala', countryCode: 'UG' },
  { name: 'Montevideo', countryCode: 'UY' }, { name: 'Tashkent', countryCode: 'UZ' },
  { name: 'Port Vila', countryCode: 'VU' }, { name: 'Vatican City', countryCode: 'VA' },
  { name: 'Caracas', countryCode: 'VE' }, { name: 'Sanaa', countryCode: 'YE' },
  { name: 'Lusaka', countryCode: 'ZM' }, { name: 'Harare', countryCode: 'ZW' },
];
