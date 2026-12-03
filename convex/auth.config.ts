const hostname = process.env.CLERK_HOSTNAME;

const authConfig = {
  providers: hostname ? [{ domain: `https://${hostname}`, applicationID: "convex" }] : [],
};

export default authConfig;
