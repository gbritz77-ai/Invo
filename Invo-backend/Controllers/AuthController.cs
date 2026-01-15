using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Invo.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using BCryptNet = BCrypt.Net.BCrypt;
using Invo.DTO;

namespace Invo.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly InvoDbContext _db;

        public AuthController(IConfiguration config, InvoDbContext db)
        {
            _config = config;
            _db = db;
        }

        // POST: api/auth/login
        [AllowAnonymous]
        [HttpPost("login")]
        [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public IActionResult Login([FromBody] LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Username) ||
                string.IsNullOrWhiteSpace(request.Password))
            {
                return Unauthorized("Invalid username or password");
            }

            if (!IsValidUser(request.Username, request.Password, out var user))
            {
                return Unauthorized("Invalid username or password");
            }

            var jwtSection = _config.GetSection("Jwt");
            var key = jwtSection.GetValue<string>("Key")!;
            var issuer = jwtSection.GetValue<string>("Issuer")!;
            var audience = jwtSection.GetValue<string>("Audience")!;
            var expiresMinutes = jwtSection.GetValue<int>("ExpiresMinutes");

            var keyBytes = Encoding.UTF8.GetBytes(key);
            var creds = new SigningCredentials(
                new SymmetricSecurityKey(keyBytes),
                SecurityAlgorithms.HmacSha256
            );

            var claims = new List<Claim>
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Username),
                new Claim(ClaimTypes.Role, user.Role.ToString())
            };

            var expires = DateTime.UtcNow.AddMinutes(expiresMinutes);

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                notBefore: DateTime.UtcNow,
                expires: expires,
                signingCredentials: creds
            );

            var tokenString = new JwtSecurityTokenHandler().WriteToken(token);

            return Ok(new LoginResponse
            {
                Token = tokenString,
                ExpiresAt = expires,
                Username = user.Username,
                Role = user.Role.ToString()
            });
        }

        private bool IsValidUser(string username, string password, out User? user)
        {
            user = _db.Users.SingleOrDefault(u => u.Username == username);

            if (user == null)
                return false;

            if (string.IsNullOrWhiteSpace(user.PasswordHash))
                return false;

            var ok = BCryptNet.Verify(password, user.PasswordHash);
            return ok;
        }
    }
}
