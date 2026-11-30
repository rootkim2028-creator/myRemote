# Spotify 플레이리스트 내보내기 설정

1. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)에 앱을 등록합니다.
2. 앱 설정의 Redirect URIs에 `http://127.0.0.1:3000/api/spotify/callback`을 추가합니다. Spotify는 로컬 Redirect URI에서 `localhost` 대신 `127.0.0.1` loopback 주소를 요구합니다.
3. `web/.env.local`에 다음 값을 채웁니다.

```env
SPOTIFY_CLIENT_ID=Spotify_Dashboard_Client_ID
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback
SPOTIFY_SESSION_SECRET=32자_이상의_무작위_비밀값
```

비밀값은 PowerShell 또는 Node.js에서 다음 명령으로 만들 수 있습니다.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

4. 개발 서버를 재시작하고 `http://127.0.0.1:3000`으로 접속합니다. 곡 화면의 곡 제목 옆 Spotify 버튼이나 저장한 곡 화면에서 계정을 연결한 뒤, 저장한 곡으로 플레이리스트를 만듭니다.

인증은 Authorization Code + PKCE를 사용합니다. 액세스/리프레시 토큰은 JavaScript에서 읽을 수 없는 HttpOnly 쿠키에 암호화해 저장하며, Client ID 외에 Client Secret은 사용하지 않습니다. 공개 플레이리스트는 선택 사항이며 기본은 비공개입니다.

Spotify 개발 모드 앱은 소유자의 Premium 구독이 필요하고 허용 사용자 수가 제한될 수 있습니다. 팀원·외부 사용자에게 공개할 계획이라면 Spotify Developer Dashboard의 현재 앱 모드와 쿼터 요건을 확인해야 합니다.
