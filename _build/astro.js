/* Schlyter low-precision ephemeris: sun, moon, planets. Degrees in, degrees out. */
var D2R = Math.PI / 180, R2D = 180 / Math.PI;
function sind(x) { return Math.sin(x * D2R); }
function cosd(x) { return Math.cos(x * D2R); }
function dayNum(ms) { return ms / 86400000 + 2440587.5 - 2451543.5; }
function rev(x) { x = x % 360; return x < 0 ? x + 360 : x; }

function sunPos(d) {
  var w = 282.9404 + 4.70935e-5 * d;
  var e = 0.016709 - 1.151e-9 * d;
  var M = rev(356.0470 + 0.9856002585 * d);
  var E = M + R2D * e * sind(M) * (1 + e * cosd(M));
  var xv = cosd(E) - e, yv = Math.sqrt(1 - e * e) * sind(E);
  var v = Math.atan2(yv, xv) * R2D;
  var r = Math.sqrt(xv * xv + yv * yv);
  var lon = rev(v + w);
  return { lon: lon, r: r, M: M, w: w, Ls: rev(M + w), x: r * cosd(lon), y: r * sind(lon), e: e };
}

function moonPos(d, sun) {
  var N = rev(125.1228 - 0.0529538083 * d);
  var i = 5.1454;
  var w = rev(318.0634 + 0.1643573223 * d);
  var a = 60.2666, e = 0.054900;
  var M = rev(115.3654 + 13.0649929509 * d);
  var E = M + R2D * e * sind(M) * (1 + e * cosd(M));
  for (var k = 0; k < 3; k++) {
    E = E - (E - R2D * e * sind(E) - M) / (1 - e * cosd(E));
  }
  var xv = a * (cosd(E) - e), yv = a * Math.sqrt(1 - e * e) * sind(E);
  var v = Math.atan2(yv, xv) * R2D;
  var r = Math.sqrt(xv * xv + yv * yv);
  var xh = r * (cosd(N) * cosd(v + w) - sind(N) * sind(v + w) * cosd(i));
  var yh = r * (sind(N) * cosd(v + w) + cosd(N) * sind(v + w) * cosd(i));
  var zh = r * (sind(v + w) * sind(i));
  var lon = Math.atan2(yh, xh) * R2D;
  var lat = Math.atan2(zh, Math.sqrt(xh * xh + yh * yh)) * R2D;
  var Ls = sun.Ls, Lm = rev(M + w + N), Dm = rev(Lm - Ls), F = rev(Lm - N), Ms = sun.M, Mm = M;
  lon += -1.274 * sind(Mm - 2 * Dm) + 0.658 * sind(2 * Dm) - 0.186 * sind(Ms)
    - 0.059 * sind(2 * Mm - 2 * Dm) - 0.057 * sind(Mm - 2 * Dm + Ms) + 0.053 * sind(Mm + 2 * Dm)
    + 0.046 * sind(2 * Dm - Ms) + 0.041 * sind(Mm - Ms) - 0.035 * sind(Dm) - 0.031 * sind(Mm + Ms)
    - 0.015 * sind(2 * F - 2 * Dm) + 0.011 * sind(Mm - 4 * Dm);
  lat += -0.173 * sind(F - 2 * Dm) - 0.055 * sind(Mm - F - 2 * Dm) - 0.046 * sind(Mm + F - 2 * Dm)
    + 0.033 * sind(F + 2 * Dm) + 0.017 * sind(2 * Mm + F);
  r += -0.58 * cosd(Mm - 2 * Dm) - 0.46 * cosd(2 * Dm);
  return { lon: lon, lat: lat, r: r };
}

var PLANET_EL = {
  mercury: { N: [48.3313, 3.24587e-5], i: [7.0047, 5.00e-8], w: [29.1241, 1.01444e-5], a: [0.387098, 0], e: [0.205635, 5.59e-10], M: [168.6562, 4.0923344368] },
  venus:   { N: [76.6799, 2.46590e-5], i: [3.3946, 2.75e-8], w: [54.8910, 1.38374e-5], a: [0.723330, 0], e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244] },
  mars:    { N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5], a: [1.523688, 0], e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766] },
  jupiter: { N: [100.4542, 2.76854e-5], i: [1.3030, -1.557e-7], w: [273.8777, 1.64505e-5], a: [5.20256, 0], e: [0.048498, 4.469e-9], M: [19.8950, 0.0830853001] },
  saturn:  { N: [113.6634, 2.38980e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5], a: [9.55475, 0], e: [0.055546, -9.499e-9], M: [316.9670, 0.0334442282] }
};

function planetPos(d, name, sun) {
  var el = PLANET_EL[name];
  var N = rev(el.N[0] + el.N[1] * d);
  var i = el.i[0] + el.i[1] * d;
  var w = rev(el.w[0] + el.w[1] * d);
  var a = el.a[0], e = el.e[0] + el.e[1] * d;
  var M = rev(el.M[0] + el.M[1] * d);
  var E = M + R2D * e * sind(M) * (1 + e * cosd(M));
  for (var k = 0; k < 3; k++) E = E - (E - R2D * e * sind(E) - M) / (1 - e * cosd(E));
  var xv = a * (cosd(E) - e), yv = a * Math.sqrt(1 - e * e) * sind(E);
  var v = Math.atan2(yv, xv) * R2D, r = Math.sqrt(xv * xv + yv * yv);
  var xh = r * (cosd(N) * cosd(v + w) - sind(N) * sind(v + w) * cosd(i));
  var yh = r * (sind(N) * cosd(v + w) + cosd(N) * sind(v + w) * cosd(i));
  var zh = r * (sind(v + w) * sind(i));
  var xg = xh + sun.x, yg = yh + sun.y, zg = zh;
  var lon = Math.atan2(yg, xg) * R2D, lat = Math.atan2(zg, Math.sqrt(xg * xg + yg * yg)) * R2D;
  return { lon: lon, lat: lat, r: Math.sqrt(xg * xg + yg * yg + zg * zg) };
}

function eclToEqu(lon, lat, d) {
  var ecl = 23.4393 - 3.563e-7 * d;
  var x = cosd(lat) * cosd(lon), y = cosd(lat) * sind(lon), z = sind(lat);
  var ye = y * cosd(ecl) - z * sind(ecl), ze = y * sind(ecl) + z * cosd(ecl);
  var ra = rev(Math.atan2(ye, x) * R2D);
  var dec = Math.atan2(ze, Math.sqrt(x * x + ye * ye)) * R2D;
  return { ra: ra, dec: dec };
}

function gmst0(d, sun) { return rev(sun.Ls + 180); }

function altAz(ra, dec, ms, lon, lat, sun, d) {
  var ut = ((ms % 86400000) + 86400000) % 86400000 / 3600000;
  var lst = rev(gmst0(d, sun) + ut * 15 + lon);
  var ha = rev(lst - ra);
  var alt = Math.asin(sind(lat) * sind(dec) + cosd(lat) * cosd(dec) * cosd(ha)) * R2D;
  return alt;
}

function bodyRaDec(name, ms, sun, d) {
  if (name === 'sun') { var s = sunPos(d); return eclToEqu(s.lon, 0, d); }
  if (name === 'moon') { var m = moonPos(d, sun); return eclToEqu(m.lon, m.lat, d); }
  var p = planetPos(d, name, sun); return eclToEqu(p.lon, p.lat, d);
}

/* rise / set within the local day starting at local midnight (ms0), horizon in degrees */
function riseSet(name, ms0, lon, lat, horizon) {
  var step = 5 * 60000, prev = null, rise = null, set = null;
  for (var t = ms0; t <= ms0 + 86400000; t += step) {
    var d = dayNum(t), sun = sunPos(d);
    var rd = bodyRaDec(name, t, sun, d);
    var alt = altAz(rd.ra, rd.dec, t, lon, lat, sun, d);
    var above = alt > horizon;
    if (prev !== null && above !== prev) {
      var lo = t - step, hi = t, mid;
      for (var k = 0; k < 12; k++) {
        mid = (lo + hi) / 2;
        var dm = dayNum(mid), sm = sunPos(dm), rm = bodyRaDec(name, mid, sm, dm);
        var am = altAz(rm.ra, rm.dec, mid, lon, lat, sm, dm);
        if ((am > horizon) === prev) lo = mid; else hi = mid;
      }
      var tt = (lo + hi) / 2;
      if (above && rise === null) rise = tt;
      if (!above && set === null) set = tt;
    }
    prev = above;
  }
  return { rise: rise, set: set };
}

/* illuminated fraction of the moon from true elongation */
function moonIllum(ms) {
  var d = dayNum(ms), sun = sunPos(d), m = moonPos(d, sun);
  var elong = Math.acos(cosd(m.lat) * cosd(m.lon - sun.lon)) * R2D;
  return (1 - Math.cos(elong * D2R)) / 2;
}
