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
}

export interface CitySeed {
  name: string;
  countryCode: string;
}

export const COUNTRY_SEED: CountrySeed[] = [
  { code: 'AF', name: 'Afghanistan' }, { code: 'AL', name: 'Albania' }, { code: 'DZ', name: 'Algeria' },
  { code: 'AD', name: 'Andorra' }, { code: 'AO', name: 'Angola' }, { code: 'AG', name: 'Antigua and Barbuda' },
  { code: 'AR', name: 'Argentina' }, { code: 'AM', name: 'Armenia' }, { code: 'AU', name: 'Australia' },
  { code: 'AT', name: 'Austria' }, { code: 'AZ', name: 'Azerbaijan' }, { code: 'BS', name: 'Bahamas' },
  { code: 'BH', name: 'Bahrain' }, { code: 'BD', name: 'Bangladesh' }, { code: 'BB', name: 'Barbados' },
  { code: 'BY', name: 'Belarus' }, { code: 'BE', name: 'Belgium' }, { code: 'BZ', name: 'Belize' },
  { code: 'BJ', name: 'Benin' }, { code: 'BT', name: 'Bhutan' }, { code: 'BO', name: 'Bolivia' },
  { code: 'BA', name: 'Bosnia and Herzegovina' }, { code: 'BW', name: 'Botswana' }, { code: 'BR', name: 'Brazil' },
  { code: 'BN', name: 'Brunei' }, { code: 'BG', name: 'Bulgaria' }, { code: 'BF', name: 'Burkina Faso' },
  { code: 'BI', name: 'Burundi' }, { code: 'KH', name: 'Cambodia' }, { code: 'CM', name: 'Cameroon' },
  { code: 'CA', name: 'Canada' }, { code: 'CV', name: 'Cape Verde' }, { code: 'CF', name: 'Central African Republic' },
  { code: 'TD', name: 'Chad' }, { code: 'CL', name: 'Chile' }, { code: 'CN', name: 'China' },
  { code: 'CO', name: 'Colombia' }, { code: 'KM', name: 'Comoros' }, { code: 'CG', name: 'Congo' },
  { code: 'CD', name: 'Congo (DRC)' }, { code: 'CR', name: 'Costa Rica' }, { code: 'HR', name: 'Croatia' },
  { code: 'CU', name: 'Cuba' }, { code: 'CY', name: 'Cyprus' }, { code: 'CZ', name: 'Czech Republic' },
  { code: 'DK', name: 'Denmark' }, { code: 'DJ', name: 'Djibouti' }, { code: 'DM', name: 'Dominica' },
  { code: 'DO', name: 'Dominican Republic' }, { code: 'EC', name: 'Ecuador' }, { code: 'EG', name: 'Egypt' },
  { code: 'SV', name: 'El Salvador' }, { code: 'GQ', name: 'Equatorial Guinea' }, { code: 'ER', name: 'Eritrea' },
  { code: 'EE', name: 'Estonia' }, { code: 'SZ', name: 'Eswatini' }, { code: 'ET', name: 'Ethiopia' },
  { code: 'FJ', name: 'Fiji' }, { code: 'FI', name: 'Finland' }, { code: 'FR', name: 'France' },
  { code: 'GA', name: 'Gabon' }, { code: 'GM', name: 'Gambia' }, { code: 'GE', name: 'Georgia' },
  { code: 'DE', name: 'Germany' }, { code: 'GH', name: 'Ghana' }, { code: 'GR', name: 'Greece' },
  { code: 'GD', name: 'Grenada' }, { code: 'GT', name: 'Guatemala' }, { code: 'GN', name: 'Guinea' },
  { code: 'GW', name: 'Guinea-Bissau' }, { code: 'GY', name: 'Guyana' }, { code: 'HT', name: 'Haiti' },
  { code: 'HN', name: 'Honduras' }, { code: 'HK', name: 'Hong Kong' }, { code: 'HU', name: 'Hungary' },
  { code: 'IS', name: 'Iceland' }, { code: 'IN', name: 'India' }, { code: 'ID', name: 'Indonesia' },
  { code: 'IR', name: 'Iran' }, { code: 'IQ', name: 'Iraq' }, { code: 'IE', name: 'Ireland' },
  { code: 'IL', name: 'Israel' }, { code: 'IT', name: 'Italy' }, { code: 'JM', name: 'Jamaica' },
  { code: 'JP', name: 'Japan' }, { code: 'JO', name: 'Jordan' }, { code: 'KZ', name: 'Kazakhstan' },
  { code: 'KE', name: 'Kenya' }, { code: 'KI', name: 'Kiribati' }, { code: 'KW', name: 'Kuwait' },
  { code: 'KG', name: 'Kyrgyzstan' }, { code: 'LA', name: 'Laos' }, { code: 'LV', name: 'Latvia' },
  { code: 'LB', name: 'Lebanon' }, { code: 'LS', name: 'Lesotho' }, { code: 'LR', name: 'Liberia' },
  { code: 'LY', name: 'Libya' }, { code: 'LI', name: 'Liechtenstein' }, { code: 'LT', name: 'Lithuania' },
  { code: 'LU', name: 'Luxembourg' }, { code: 'MO', name: 'Macau' }, { code: 'MG', name: 'Madagascar' },
  { code: 'MW', name: 'Malawi' }, { code: 'MY', name: 'Malaysia' }, { code: 'MV', name: 'Maldives' },
  { code: 'ML', name: 'Mali' }, { code: 'MT', name: 'Malta' }, { code: 'MR', name: 'Mauritania' },
  { code: 'MU', name: 'Mauritius' }, { code: 'MX', name: 'Mexico' }, { code: 'MD', name: 'Moldova' },
  { code: 'MC', name: 'Monaco' }, { code: 'MN', name: 'Mongolia' }, { code: 'ME', name: 'Montenegro' },
  { code: 'MA', name: 'Morocco' }, { code: 'MZ', name: 'Mozambique' }, { code: 'MM', name: 'Myanmar' },
  { code: 'NA', name: 'Namibia' }, { code: 'NR', name: 'Nauru' }, { code: 'NP', name: 'Nepal' },
  { code: 'NL', name: 'Netherlands' }, { code: 'NZ', name: 'New Zealand' }, { code: 'NI', name: 'Nicaragua' },
  { code: 'NE', name: 'Niger' }, { code: 'NG', name: 'Nigeria' }, { code: 'MK', name: 'North Macedonia' },
  { code: 'NO', name: 'Norway' }, { code: 'OM', name: 'Oman' }, { code: 'PK', name: 'Pakistan' },
  { code: 'PW', name: 'Palau' }, { code: 'PA', name: 'Panama' }, { code: 'PG', name: 'Papua New Guinea' },
  { code: 'PY', name: 'Paraguay' }, { code: 'PE', name: 'Peru' }, { code: 'PH', name: 'Philippines' },
  { code: 'PL', name: 'Poland' }, { code: 'PT', name: 'Portugal' }, { code: 'QA', name: 'Qatar' },
  { code: 'RO', name: 'Romania' }, { code: 'RU', name: 'Russia' }, { code: 'RW', name: 'Rwanda' },
  { code: 'KN', name: 'Saint Kitts and Nevis' }, { code: 'LC', name: 'Saint Lucia' },
  { code: 'VC', name: 'Saint Vincent and the Grenadines' }, { code: 'WS', name: 'Samoa' },
  { code: 'SM', name: 'San Marino' }, { code: 'ST', name: 'Sao Tome and Principe' },
  { code: 'SA', name: 'Saudi Arabia' }, { code: 'SN', name: 'Senegal' }, { code: 'RS', name: 'Serbia' },
  { code: 'SC', name: 'Seychelles' }, { code: 'SL', name: 'Sierra Leone' }, { code: 'SG', name: 'Singapore' },
  { code: 'SK', name: 'Slovakia' }, { code: 'SI', name: 'Slovenia' }, { code: 'SB', name: 'Solomon Islands' },
  { code: 'SO', name: 'Somalia' }, { code: 'ZA', name: 'South Africa' }, { code: 'KR', name: 'South Korea' },
  { code: 'SS', name: 'South Sudan' }, { code: 'ES', name: 'Spain' }, { code: 'LK', name: 'Sri Lanka' },
  { code: 'SD', name: 'Sudan' }, { code: 'SR', name: 'Suriname' }, { code: 'SE', name: 'Sweden' },
  { code: 'CH', name: 'Switzerland' }, { code: 'SY', name: 'Syria' }, { code: 'TW', name: 'Taiwan' },
  { code: 'TJ', name: 'Tajikistan' }, { code: 'TZ', name: 'Tanzania' }, { code: 'TH', name: 'Thailand' },
  { code: 'TL', name: 'Timor-Leste' }, { code: 'TG', name: 'Togo' }, { code: 'TO', name: 'Tonga' },
  { code: 'TT', name: 'Trinidad and Tobago' }, { code: 'TN', name: 'Tunisia' }, { code: 'TR', name: 'Turkey' },
  { code: 'TM', name: 'Turkmenistan' }, { code: 'TV', name: 'Tuvalu' }, { code: 'UG', name: 'Uganda' },
  { code: 'UA', name: 'Ukraine' }, { code: 'AE', name: 'United Arab Emirates' },
  { code: 'GB', name: 'United Kingdom' }, { code: 'US', name: 'United States' }, { code: 'UY', name: 'Uruguay' },
  { code: 'UZ', name: 'Uzbekistan' }, { code: 'VU', name: 'Vanuatu' }, { code: 'VA', name: 'Vatican City' },
  { code: 'VE', name: 'Venezuela' }, { code: 'VN', name: 'Vietnam' }, { code: 'YE', name: 'Yemen' },
  { code: 'ZM', name: 'Zambia' }, { code: 'ZW', name: 'Zimbabwe' },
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
