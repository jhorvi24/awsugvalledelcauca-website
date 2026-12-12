import type { APIRoute, GetStaticPaths } from 'astro';
import { allEvents, eventSlug, toICS, type MeetupEvent } from '../../lib/events';

export const getStaticPaths = (() =>
  allEvents().map((event) => ({ params: { slug: eventSlug(event) }, props: { event } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { event } = props as { event: MeetupEvent };
  return new Response(toICS(event), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${eventSlug(event)}.ics"`,
    },
  });
};
