$body = @{email='admin@sistema.com'; password='Admin@123'} | ConvertTo-Json
$response = Invoke-WebRequest -Uri 'http://localhost:3333/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
$response.Content