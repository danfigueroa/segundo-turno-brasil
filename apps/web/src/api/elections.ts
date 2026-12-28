import { electionOverviewSchema, electionStateSchema } from '@stb/contracts';
import { OFFICE_INFO, type Office, type StateCode } from '@stb/domain';
import { useQuery } from '@tanstack/react-query';

/** Reads an archived election: a static file that never changes while the page is open. */
async function fetchArchive(office: Office, scope: string): Promise<unknown> {
  const response = await fetch(`/data/${OFFICE_INFO[office].year}/${office}/${scope}.json`);
  if (!response.ok) throw new Error(`Election data: HTTP ${response.status}`);
  return response.json();
}

/** The result of an office in every state. */
export function useElectionOverview(office: Office) {
  return useQuery({
    queryKey: ['election', office],
    queryFn: async () => electionOverviewSchema.parse(await fetchArchive(office, 'br')),
    staleTime: Infinity,
  });
}

/** The result of an office in a state and in each of its cities. */
export function useElectionState(office: Office, uf: StateCode | undefined) {
  return useQuery({
    queryKey: ['election', office, uf],
    queryFn: async () =>
      electionStateSchema.parse(await fetchArchive(office, (uf ?? '').toLowerCase())),
    enabled: uf !== undefined,
    staleTime: Infinity,
  });
}
