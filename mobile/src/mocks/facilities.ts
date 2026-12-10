// MOCK — obiekty sportowe w Lublinie (3 szkoły, 6 obiektów). Usuwane przed demo.
import { ApiError } from '../api/errors';
import type { Facility } from '../api/types';
import type { MockHandler } from './index';

// MOCK — identyfikatory szkół
const SCHOOL_A = '00000000-0000-0000-0000-0000000000aa';
const SCHOOL_B = '00000000-0000-0000-0000-0000000000bb';
const SCHOOL_C = '00000000-0000-0000-0000-0000000000cc';

// MOCK
export const mockFacilities: Facility[] = [
  {
    id: '00000000-0000-0000-0000-000000000f01',
    schoolId: SCHOOL_A,
    name: 'Boisko Orlik',
    type: 'PITCH',
    description: 'Boisko ze sztuczną nawierzchnią do piłki nożnej, oświetlone wieczorem.',
    address: 'ul. Radziszewskiego 6, Lublin',
    latitude: 51.2456,
    longitude: 22.5446,
    capacity: 22,
  },
  {
    id: '00000000-0000-0000-0000-000000000f02',
    schoolId: SCHOOL_A,
    name: 'Sala gimnastyczna',
    type: 'GYM',
    description: 'Duża sala z koszami do koszykówki i siatką do siatkówki.',
    address: 'ul. Radziszewskiego 6, Lublin',
    latitude: 51.2459,
    longitude: 22.5452,
    capacity: 30,
  },
  {
    id: '00000000-0000-0000-0000-000000000f03',
    schoolId: SCHOOL_B,
    name: 'Basen szkolny',
    type: 'POOL',
    description: 'Basen 25 m, 4 tory. Wymagany czepek.',
    address: 'al. Kraśnicka 100, Lublin',
    latitude: 51.2268,
    longitude: 22.5161,
    capacity: 16,
  },
  {
    id: '00000000-0000-0000-0000-000000000f04',
    schoolId: SCHOOL_B,
    name: 'Kort tenisowy',
    type: 'COURT',
    description: 'Kort z nawierzchnią akrylową, siatka na miejscu.',
    address: 'al. Kraśnicka 100, Lublin',
    latitude: 51.2272,
    longitude: 22.5172,
    capacity: 4,
  },
  {
    id: '00000000-0000-0000-0000-000000000f05',
    schoolId: SCHOOL_C,
    name: 'Boisko wielofunkcyjne',
    type: 'PITCH',
    description: null,
    address: 'ul. Lwowska 15, Lublin',
    latitude: 51.2393,
    longitude: 22.5778,
    capacity: 14,
  },
  {
    id: '00000000-0000-0000-0000-000000000f06',
    schoolId: SCHOOL_C,
    name: 'Ścianka wspinaczkowa',
    type: 'OTHER',
    description: 'Ścianka 8 m z asekuracją. Tylko z własnym sprzętem.',
    address: null,
    latitude: 51.2398,
    longitude: 22.5786,
    capacity: null,
  },
];

// MOCK
export const facilityHandlers: MockHandler[] = [
  {
    method: 'GET',
    path: '/facilities',
    handle: ({ query }) =>
      mockFacilities.filter(
        (f) => (!query.type || f.type === query.type) && (!query.schoolId || f.schoolId === query.schoolId),
      ),
  },
  {
    method: 'GET',
    path: '/facilities/:id',
    handle: ({ params }) => {
      const facility = mockFacilities.find((f) => f.id === params.id);
      if (!facility) throw new ApiError('FACILITY_NOT_FOUND', 'Nie znaleziono obiektu.', 404);
      return facility;
    },
  },
];
