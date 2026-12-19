/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    // The widget is loaded from customers' websites.
    return [
      { source: "/embed.js", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Cache-Control", value: "public, max-age=300" }] },
    ];
  },
};
export default nextConfig;
