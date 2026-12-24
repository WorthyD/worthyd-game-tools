# data-access-steam-web-api

Server-side client for the Steam Web API (`@steam-achievements/server/steam-web-api`). It needs the
Steam API key, so only the proxy API (`steam-achievements-api`) may import it. Never import it from
a client app or an Angular lib: that would ship the key-handling code to browsers.
