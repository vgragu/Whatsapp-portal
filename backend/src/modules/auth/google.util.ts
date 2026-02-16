import axios from "axios";

export async function verifyGoogleAccessToken(accessToken: string) {
  const response = await axios.get(
    `https://www.googleapis.com/oauth2/v3/userinfo?access_token=${accessToken}`
  );

  if (response.status !== 200) {
    throw new Error('Invalid Google access token');
  }

  const user = await response.data;

  return {
    provider: 'google',
    googleId: user.sub,
    email: user.email,
    name: user.name,
    picture: user.picture,
  };
}
