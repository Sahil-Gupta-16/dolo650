/**
 * OAuth redirect handler for Expo Router.
 *
 * When GitHub redirects to gitlane://oauthredirect?code=...,
 * Expo Router renders this screen. `maybeCompleteAuthSession()` detects
 * the auth code and passes it back to `useAuthRequest`, closing the browser.
 */
import { useEffect } from 'react';
import * as WebBrowser from 'expo-web-browser';

export default function OAuthRedirect() {
    useEffect(() => {
        // Must be called inside the component so native modules are ready
        WebBrowser.maybeCompleteAuthSession();
    }, []);

    return null;
}
