// Lets the page editor see when a change has reached the live site.
export const GET = () => new Response(process.env.GITHUB_SHA ?? 'local');
