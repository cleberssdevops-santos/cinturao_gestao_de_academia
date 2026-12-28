$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1YzA2N2UxNC0xOTljLTQ0NWQtOWMzOC04NGY3ZGEyZTU0MzMiLCJlbWFpbCI6ImFkbWluQHNpc3RlbWEuY29tIiwibmFtZSI6IkFkbWluaXN0cmFkb3IgZG8gU2lzdGVtYSIsInRlbmFudElkIjoiNjliOTc0ZmItOWYwNi00MDY5LTkyOGYtYjI2MTVhMWZmYjRkIiwidGVuYW50U2x1ZyI6Im9yZ2FuaXphY2FvLXByaW5jaXBhbCIsInJvbGUiOiJTVVBFUl9BRE1JTiIsImlhdCI6MTc5NzQzMTgxNywiZXhwIjoxNzk3NDMyNzE3fQ.ENZ-omc1J-GdqogPK_l1J0xvWj5IoE9am_h4fKe6rqg"
$headers = @{Authorization = "Bearer $token"}
$body = @{tenantId='c06ac9f6-0882-4e38-a25b-c2108fa139d4'} | ConvertTo-Json
$response = Invoke-WebRequest -Uri 'http://localhost:3333/auth/switch-tenant' -Method POST -ContentType 'application/json' -Headers $headers -Body $body -UseBasicParsing
$response.Content