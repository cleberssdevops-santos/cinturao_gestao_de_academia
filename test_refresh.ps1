# First login to get the refresh token cookie
$body = @{email='admin@sistema.com'; password='Admin@123'} | ConvertTo-Json
$loginResponse = Invoke-WebRequest -Uri 'http://localhost:3333/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing -SessionVariable sess

# Extract cookies from session
$cookies = $sess.Value.Cookies
$cookies

# Now test refresh with the cookie - send empty JSON body
$refreshResponse = Invoke-WebRequest -Uri 'http://localhost:3333/auth/refresh' -Method POST -ContentType 'application/json' -Body '{}' -WebSession $sess -UseBasicParsing
$refreshResponse.Content