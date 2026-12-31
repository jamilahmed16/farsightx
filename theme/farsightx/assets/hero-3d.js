/*
 * FarSightX 3D scene, behind the whole home page. Plain WebGL, no library.
 * On scroll: a gold horizon gathers into a cube joined to every publication, opens into a field of
 * dust behind the sections, then returns as the horizon with the FarSightX logo above it.
 */
( function () {
	var hero = document.querySelector( '.fsx-hero' );
	var copy = hero && hero.querySelector( '.fsx-hero__copy' );
	/* No 3D for visitors who limit motion or data, or on screens too short to fit the names. */
	if ( ! copy || innerHeight < 480 || matchMedia( '(prefers-reduced-motion: reduce)' ).matches || ( navigator.connection && navigator.connection.saveData ) ) {
		return;
	}
	var canvas = document.createElement( 'canvas' );
	canvas.setAttribute( 'aria-hidden', 'true' );
	var gl = canvas.getContext( 'webgl', { alpha: false, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: ! /[?&]force3d/.test( location.search ) } );
	if ( ! gl ) {
		return;
	}

	/* The names come from the publications list below, which the cube replaces while the 3D runs. */
	var pubs = [].slice.call( document.querySelectorAll( '.fsx-pub' ), 0, 16 ).map( function ( el ) {
		var link = el.querySelector( 'a' ), niche = el.querySelector( '.fsx-pub__niche' );
		return { name: link.textContent, url: link.href, niche: niche ? niche.textContent : '', live: ! el.closest( '.fsx-pubs--soon' ) };
	} );
	if ( pubs.length < 2 ) {
		return;
	}

	var TERRAIN = [
		'precision highp float;',
		'uniform float uTime, uAspect, uIntro, uMorph, uHorizon; uniform vec2 uLook;',
		'float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }',
		'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }',
		'float ridge(vec2 p){ return 1. - abs(noise(p) * 2. - 1.); }',
		'float height(vec2 w){',
		'  vec2 q = w + vec2(0., uTime * .22);',
		'  float h = pow(ridge(q * vec2(.17, .24) + 7.), 2.) * .95 + ridge(q * vec2(.42, .6) + 31.) * .26 + noise(q * 1.7) * .06;',
		'  float far = smoothstep(9., 44., w.y);',
		'  return h * mix(.62, 4.6, far) * uIntro;',
		'}',
		'vec2 ground(vec2 uv){ float z = 1.15 * pow(44., uv.y); return vec2((uv.x * 2. - 1.) * (z * uAspect * .8 + .55), z); }',
		'vec4 project(vec3 w){ float z = max(w.z, .1); return vec4((w.x - uLook.x * .35) * 1.35 / uAspect, (w.y - 1.32 - uLook.y * .12) * 1.35 + uHorizon * z, z * z * .034 - .12, z); }',
	].join( '\n' );
	var SUN = 'const vec3 NIGHT = vec3(.0392); const vec3 GOLD = vec3(.74, .52, .19); const vec3 HOT = vec3(1., .82, .58);';

	function program( vs, fs ) {
		var p = gl.createProgram();
		[ [ gl.VERTEX_SHADER, vs ], [ gl.FRAGMENT_SHADER, fs ] ].forEach( function ( s ) {
			var sh = gl.createShader( s[ 0 ] );
			gl.shaderSource( sh, s[ 1 ] );
			gl.compileShader( sh );
			gl.attachShader( p, sh );
		} );
		gl.bindAttribLocation( p, 0, 'aUv' );
		gl.linkProgram( p );
		if ( ! gl.getProgramParameter( p, gl.LINK_STATUS ) ) {
			throw new Error( 'hero-3d: ' + ( gl.getProgramInfoLog( p ) || '' ) + gl.getAttachedShaders( p ).map( function ( s ) { return gl.getShaderInfoLog( s ); } ).join( '' ) );
		}
		var u = {};
		for ( var i = 0; i < gl.getProgramParameter( p, gl.ACTIVE_UNIFORMS ); i++ ) {
			var n = gl.getActiveUniform( p, i ).name.replace( '[0]', '' );
			u[ n ] = gl.getUniformLocation( p, n );
		}
		return { p: p, u: u };
	}

	var sky, land, dust;
	try {
		sky = program(
			'attribute vec2 aUv; varying vec2 v; void main(){ v = aUv * 2. - 1.; gl_Position = vec4(v, 0., 1.); }',
			'precision highp float; varying vec2 v; uniform float uAspect, uMorph, uHorizon, uIntro, uSun;' + SUN +
			'void main(){ vec2 d = (v - vec2(uSun, uHorizon + .06)) * vec2(uAspect, 1.);' +
			'float g = exp(-length(d * vec2(.62, 1.9)) * 1.75) + .55 * exp(-length(d * vec2(.9, 2.6)) * 4.6); float band = exp(-d.y * d.y * 14.) * .16;' +
			'vec3 c = NIGHT * .75 + mix(vec3(.74, .54, .15), vec3(1., .8, .4), clamp(g * .75, 0., 1.)) * (g * .56 + band) * mix(1., .24, uMorph) * uIntro;' +
			'c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.; gl_FragColor = vec4(c, 1.); }'
		);
		land = program(
			TERRAIN + 'attribute vec2 aUv; varying float vZ; varying vec2 vP; varying float vH; void main(){ vec2 g = ground(aUv); float h = height(g); vec4 c = project(vec3(g.x, h - uMorph * uMorph * g.y * 1.1 - .012 * g.y * .4, g.y)); vZ = g.y; vH = h; vP = c.xy / c.w; gl_Position = c; }',
			'precision highp float; varying float vZ, vH; varying vec2 vP; uniform float uAspect, uMorph, uSun;' + SUN +
			'void main(){ float fog = smoothstep(7., 52., vZ); float s = exp(-abs(vP.x - uSun) * uAspect * .75); vec3 c = mix(NIGHT * .62, mix(NIGHT, GOLD, .10 + .42 * s), fog * fog * .8); gl_FragColor = vec4(mix(c, NIGHT * .75, uMorph), 1.); }'
		);
		dust = program(
			TERRAIN + [
				'attribute vec2 aUv; attribute vec4 aRnd; attribute vec3 aTo; attribute vec4 aMark;',
				'uniform vec3 uHub; uniform vec2 uPx, uMark; uniform float uDpr, uSun, uField, uEnd, uScroll, uMarkSize; varying vec3 vC;', SUN,
				'void main(){',
				'  vec2 g = ground(aUv); float h = 0., z = g.y, back = 0.;',
				/* The land is only worked out while it can be seen. */
				'  if (uField < 1. || uEnd > 0.) { h = height(g); back = height(g + vec2(0., .02 + z * .03)); }',
				'  float crest = smoothstep(-.02, .05, (h - back) / (.02 + z * .03) + .02);',
				'  vec4 c = project(vec3(g.x, h + .004 * z, z)); vec2 a = c.xy / c.w;',
				'  float sun = exp(-abs(a.x - uSun) * uAspect * .8); float far = smoothstep(2., 40., z);',
				/* Light travelling along the ridges. */
				'  float lane = floor(aUv.y * 34.); float run = fract(aUv.x * .8 - uTime * (.035 + .05 * hash(vec2(lane, 3.))) + hash(vec2(lane, 9.)));',
				'  float pulse = smoothstep(.93, .995, run) * step(.55, hash(vec2(lane, 5.))) * smoothstep(.22, .0, abs(fract(aUv.y * 34.) - .5));',
				'  float twinkle = .75 + .25 * sin(uTime * (1. + aRnd.x * 2.) + aRnd.y * 40.);',
				'  float light = (.08 + .42 * crest + .75 * sun * crest) * mix(.75, 1.15, far) * twinkle + pulse * 1.5;',
				'  vec3 col = mix(GOLD, HOT, clamp(sun * crest * .8 + pulse, 0., 1.)) * light;',
				'  float size = mix(2.5, 1.25, smoothstep(1.2, 12., z)) * (.65 + .7 * aRnd.z) + pulse * 1.8;',
				/* Gathering: each particle leaves at its own moment. */
				'  float stay = step(.86, aRnd.w);',
				'  float m = smoothstep(aRnd.x * .42, aRnd.x * .42 + .58, uMorph) * (1. - stay);',
				'  vec3 landCol = col; float landSize = size;',
				/* The dust falls into the cube, where most of it gives way to the cube's own light. */
				'  float ang = aRnd.y * 6.2832 + uTime * (.12 + .3 * aRnd.z); vec2 orb = uHub.xy + vec2(cos(ang), sin(ang)) * pow(aRnd.z, 1.3) * uHub.z / uPx;',
				'  vec2 bend = vec2(sin(aRnd.y * 6.28), cos(aRnd.x * 6.28)) * .22 * sin(m * 3.1416);',
				'  vec2 pos = mix(a, orb, m) + bend; float kept = step(aRnd.w, .025);',
				'  vec3 lit = mix(GOLD, HOT, aRnd.x) * mix(.16 * (1. - smoothstep(.55, .95, m)), .5 * twinkle, kept);',
				'  col = mix(col, lit, m) * mix(1., .28, stay * uMorph); size = mix(size, 1.7, m);',
				/* Opening: stars at different depths, and long arcs with light running along them. */
				'  float f = smoothstep(aRnd.y * .4, aRnd.y * .4 + .6, uField);',
				'  float near = pow(aRnd.w, 5.); float star = step(.945, fract(aRnd.x * 7.31 + aRnd.z * 3.77));',
				'  vec2 F = vec2(aUv.x * 2.3 - 1.15 - uLook.x * (.01 + .05 * near), mod(aUv.y * 2.4 + uScroll * (.16 + .9 * near) + uTime * .006, 2.4) - 1.2 - uLook.y * (.01 + .05 * near));',
				'  vec3 fc = mix(GOLD, HOT, .25 + aRnd.x * .6) * star * (.42 + .55 * near) * twinkle; float fs = star * mix(1.36, 7.65, near * near);',
				'  float t = fract(aRnd.z + aRnd.y * .37); float ax = t * 2.6 - 1.3; float id = aTo.x;',
				'  float ay = mod(id * .67 + uScroll * (.28 + .05 * mod(id, 3.)), 3.4) - 1.7 + (mod(id, 2.) < .5 ? 1. : -1.) * (.22 - .2 * ax * ax) + ax * .12 * sin(id * 2.);',
				'  float thin = step(.15, fract(aRnd.w * 9.7)); float spark = smoothstep(.06, .0, abs(fract(t - uTime * (.03 + .012 * mod(id, 3.)) + id * .31) - .5));',
				'  F = mix(F, vec2(ax, ay) + (aRnd.xy - .5) * 3. / uPx, aTo.z); fc = mix(fc, (GOLD * .22 + HOT * spark * .7) * thin, aTo.z); fs = mix(fs, (1.15 + spark) * .85, aTo.z);',
				'  pos = mix(pos, F, f) + vec2(sin(aRnd.z * 6.28), cos(aRnd.y * 6.28)) * .18 * sin(f * 3.1416); col = mix(col, fc, f); size = mix(size, fs, f);',
				/* Returning: the horizon, with the logo turning gently above it. */
				'  float e = smoothstep(aRnd.z * .4, aRnd.z * .4 + .6, uEnd); float mark = step(.5, aRnd.w) * step(.001, uMarkSize);',
				/* aMark: place in the logo, depth, and whether it is an outline (1) or fill (0), plus 2 for the gold X. */
				'  float gold = step(1.5, aMark.w), edge = aMark.w - gold * 2.;',
				'  vec3 X = aMark.xyz; float turn = sin(uTime * .3) * .26 + uLook.x * .14; X.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * X.xz;',
				'  float depth = 3.4 / (3.4 - X.z); vec2 M = uMark + vec2(X.x, X.y * uAspect) * uMarkSize * depth; float shine = smoothstep(.97, 1., sin(aMark.x * 1.6 - uTime * .7));',
				'  vec3 mc = mix(vec3(.93, .90, .84), mix(GOLD, HOT, .22) * 1.25, gold) * mix(.34, .5, edge) * (.45 + .55 * step(0., aMark.z)) * (1. + shine * .9);',
				'  vec2 E = mix(a, M, mark); pos = mix(pos, E, e) + vec2(cos(aRnd.w * 90.), sin(aRnd.x * 90.)) * .16 * sin(e * 3.1416);',
				'  col = mix(col, mix(landCol * 1.7, mc, mark), e); size = mix(size, mix(landSize, 1.5, mark), e);',
				'  float solid = max((1. - step(.02, m)) * (1. - step(.02, f)), step(.98, e) * (1. - mark));',
				'  gl_Position = vec4(pos, mix(-.9, clamp(c.z / c.w, -1., 1.), solid), 1.); gl_PointSize = size * uDpr * 1.6; vC = col * uIntro * step(.01, size);',
				'}',
			].join( '\n' ),
			'precision mediump float; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 3.2) * step(d, 1.); gl_FragColor = vec4(vC * a, 1.); }'
		);
	} catch ( e ) {
		window.console && console.warn( e.message );
		return;
	}

	/* The cube is an extra: without it, the rest of the scene still runs. */
	var cube = null;
	try {
		cube = window.fsxLattice ? window.fsxLattice( gl, program, Math.min( innerWidth, innerHeight ) < 700 ) : null;
	} catch ( e ) {
		window.console && console.warn( e.message );
	}

	/* ---------- Page structure ---------- */
	var stage = document.createElement( 'div' );
	stage.className = 'fsx-stage';
	hero.classList.add( 'is-3d' );
	hero.insertBefore( stage, copy );
	document.documentElement.classList.add( 'has-fsx-3d' );
	canvas.className = 'fsx-canvas';
	document.body.insertBefore( canvas, document.body.firstChild );
	stage.appendChild( copy );
	var points = document.createElement( 'div' );
	points.className = 'fsx-points';
	points.innerHTML = '<h2 class="fsx-points__title"></h2><ul role="list"></ul>';
	var words = [ 'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten' ];
	points.firstChild.textContent = ( words[ pubs.length ] || pubs.length ) + ' magazines. One group.';
	pubs.forEach( function ( pub ) {
		var li = document.createElement( 'li' );
		var a = document.createElement( 'a' );
		var s = document.createElement( 'small' );
		a.href = pub.url;
		a.textContent = pub.name;
		s.textContent = pub.live ? 'Live now' : 'Launching soon';
		if ( pub.niche ) {
			a.appendChild( document.createElement( 'span' ) ).textContent = pub.niche;
		}
		a.appendChild( s );
		li.className = pub.live ? 'is-live' : '';
		li.appendChild( a );
		points.lastChild.appendChild( li );
		pub.li = li;
	} );
	stage.appendChild( points );
	/* Links to the list land on the cube instead. */
	var listTitle = document.getElementById( 'publications' ), mark = document.createElement( 'span' );
	mark.className = 'fsx-points__mark';
	hero.appendChild( mark );
	if ( listTitle ) {
		listTitle.removeAttribute( 'id' );
		mark.id = 'publications';
	}

	/* ---------- Geometry ---------- */
	var small = Math.min( innerWidth, innerHeight ) < 700;
	/* Lines of light join neighbours, but never run through a name. */
	function joined( n ) {
		var next = pubs[ n + 1 ], first = pubs.filter( function ( p ) { return p.live; } ).length;
		return next && next.live === pubs[ n ].live && ( ! small || ( pubs[ n ].live ? n : n - first ) % 2 === 0 );
	}
	var COUNT = small ? 34000 : 90000;
	var data = new Float32Array( COUNT * 13 );
	var i, j;
	for ( i = 0; i < COUNT; i++ ) {
		var to = i % pubs.length;
		data.set( [ Math.random(), Math.random(), Math.random(), Math.random(), Math.random(), Math.random(), to, ( to + 1 ) % pubs.length, Math.random() < .2 && joined( to ) ? 1 : 0 ], i * 13 );
	}
	var dustBuf = gl.createBuffer();
	gl.bindBuffer( gl.ARRAY_BUFFER, dustBuf );
	gl.bufferData( gl.ARRAY_BUFFER, data, gl.STATIC_DRAW );
	/* Trace the page's own logo image, so the dust forms exactly that lettering. */
	var logo = document.querySelector( '.fsx-logo img' ), traced = false;
	function trace() {
		var w = 1400, h = Math.round( w * logo.naturalHeight / logo.naturalWidth ), c = document.createElement( 'canvas' ), px, fill = [], line = [], x, y;
		c.width = w;
		c.height = h;
		try {
			c = c.getContext( '2d' );
			c.drawImage( logo, 0, 0, w, h );
			px = c.getImageData( 0, 0, w, h ).data;
		} catch ( e ) {
			return;
		}
		function solid( X, Y ) { return X >= 0 && Y >= 0 && X < w && Y < h && px[ ( Y * w + X ) * 4 + 3 ] > 127; }
		for ( y = 0; y < h; y++ ) {
			for ( x = 0; x < w; x++ ) {
				if ( solid( x, y ) ) {
					( solid( x - 1, y ) && solid( x + 1, y ) && solid( x, y - 1 ) && solid( x, y + 1 ) ? fill : line ).push( x, y );
				}
			}
		}
		if ( ! fill.length || ! line.length ) {
			return;
		}
		for ( var n = 0; n < COUNT; n++ ) {
			var edge = Math.random() < .5, from = edge ? line : fill, at = Math.floor( Math.random() * from.length / 2 ) * 2, o = ( from[ at + 1 ] * w + from[ at ] ) * 4;
			/* Outlines run around the front and back, with a little dust on the sides between them. */
			var z = edge && Math.random() < .2 ? Math.random() * 2 - 1 : Math.random() < .68 ? 1 : -1;
			data.set( [ ( from[ at ] + Math.random() ) / w * 2 - 1, ( h / 2 - from[ at + 1 ] - Math.random() ) / w * 2, z * .035, ( edge ? 1 : 0 ) + ( px[ o ] - px[ o + 2 ] > 60 ? 2 : 0 ) ], n * 13 + 9 );
		}
		gl.bindBuffer( gl.ARRAY_BUFFER, dustBuf );
		gl.bufferData( gl.ARRAY_BUFFER, data, gl.STATIC_DRAW );
		traced = true;
	}
	function ready() {
		trace();
		if ( cube && traced ) { cube.name( logo ); }
	}
	if ( logo && logo.complete && logo.naturalWidth ) {
		ready();
	} else if ( logo ) {
		logo.addEventListener( 'load', ready );
	}
	var NX = small ? 120 : 220, NY = small ? 160 : 220, grid = [], tris = [];
	for ( j = 0; j <= NY; j++ ) {
		for ( i = 0; i <= NX; i++ ) {
			grid.push( i / NX, j / NY );
			if ( i < NX && j < NY ) {
				var k = j * ( NX + 1 ) + i;
				tris.push( k, k + 1, k + NX + 1, k + 1, k + NX + 2, k + NX + 1 );
			}
		}
	}
	var gridBuf = gl.createBuffer(), triBuf = gl.createBuffer(), quadBuf = gl.createBuffer();
	gl.bindBuffer( gl.ARRAY_BUFFER, gridBuf );
	gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( grid ), gl.STATIC_DRAW );
	gl.bindBuffer( gl.ELEMENT_ARRAY_BUFFER, triBuf );
	gl.bufferData( gl.ELEMENT_ARRAY_BUFFER, new Uint16Array( tris ), gl.STATIC_DRAW );
	gl.bindBuffer( gl.ARRAY_BUFFER, quadBuf );
	gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( [ 0, 0, 1, 0, 0, 1, 1, 1 ] ), gl.STATIC_DRAW );

	/* ---------- Layout ---------- */
	var W, H, dpr, scale = 1, hub = { x: 0, y: 0, size: 1 };
	function layout() {
		W = canvas.clientWidth;
		H = canvas.clientHeight;
		dpr = Math.min( devicePixelRatio || 1, 1.75 ) * scale;
		canvas.width = Math.round( W * dpr );
		canvas.height = Math.round( H * dpr );
		/* The cube in the middle, magazines in two columns, and a right-angled line from one to the other. */
		var narrow = W <= 720, SH = stage.clientHeight, rows = Math.ceil( pubs.length / 2 ), wires = [];
		var wide = Math.min( W - ( narrow ? 32 : 64 ), 1320 ), left = ( W - wide ) / 2;
		var top = narrow ? SH * .43 : ( SH < 640 ? 110 : Math.max( 170, SH * .25 ) ), step = ( SH * ( narrow ? .97 : .93 ) - top ) / rows, gap = narrow ? 8 : 16;
		var tall = Math.min( step - gap, 116 ), plate = narrow ? wide / 2 - 17 : Math.min( 320, W * .27 );
		hub = narrow ? { x: W / 2, y: SH * .27, size: Math.min( 58, SH * .075 ) } : { x: W / 2, y: top + step * rows / 2 - gap / 2, size: Math.min( W * .092, SH * .17 ) };
		pubs.forEach( function ( p, n ) {
			var side = n % 2 ? 1 : -1, row = Math.floor( n / 2 ), x = side < 0 ? left : left + wide - plate, y = top + row * step, mid = y + tall / 2, edge = side < 0 ? x + plate : x;
			p.li.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + plate + 'px;height:' + tall + 'px';
			if ( narrow ) {
				if ( row === rows - 1 || n + 2 >= pubs.length ) { wires.push( [ [ W / 2 + side * 5, hub.y + hub.size ], [ W / 2 + side * 5, mid ], [ edge, mid ] ] ); } else { wires.push( [ [ W / 2 + side * 5, mid ], [ edge, mid ] ] ); }
				return;
			}
			var off = row - ( rows - 1 ) / 2, from = hub.y + off * hub.size * .34, reach = Math.abs( edge - hub.x ), start = hub.size * .95;
			var lane = hub.x + side * ( start + ( reach - start ) * ( .78 - Math.abs( off ) / rows * 1.1 ) );
			wires.push( [ [ hub.x + side * start, from ], [ lane, from ], [ lane, mid ], [ edge, mid ] ] );
		} );
		if ( cube ) { cube.wire( SH < 480 ? [] : wires ); }
	}

	/* ---------- The cube's path through the middle sections ---------- */
	var stops = [ '.fsx-hero', '.fsx-pubs', '.fsx-why', '.fsx-formats', '.fsx-steps', '.fsx-faq' ].map( function ( q ) {
		var el = document.querySelector( q );
		return el && { is: q, el: el.closest( '.wp-block-group.alignfull' ) || el, slot: el.querySelector( '.fsx-slot' ), list: el };
	} ).filter( Boolean );
	function stop( s, narrow ) {
		var loose = Math.min( W * ( narrow ? .62 : .34 ), H * .5 ), box;
		if ( s.is === '.fsx-hero' ) {
			return { x: hub.x, y: hub.y + stage.getBoundingClientRect().top, size: hub.size, open: 0, alpha: 1 };
		}
		if ( s.is === '.fsx-why' && s.slot ) {
			box = s.slot.getBoundingClientRect();
			return { x: box.left + box.width / 2, y: box.top + box.height / 2, size: Math.min( box.width, box.height ) * ( narrow ? .28 : .335 ), open: 0, alpha: 1 };
		}
		if ( s.is === '.fsx-steps' ) {
			box = s.list.getBoundingClientRect();
			return { x: narrow ? W / 2 : box.right - box.width * .2, y: box.top - ( narrow ? 40 : 70 ), size: narrow ? W * .2 : 140, open: narrow ? .8 : .5, alpha: narrow ? .5 : .85 };
		}
		if ( s.is === '.fsx-faq' && ! narrow ) {
			box = s.list.parentNode.getBoundingClientRect();
			return { x: box.left + Math.max( box.width * .17, 140 ), y: box.bottom - 95, size: 98, open: 0, alpha: 1 };
		}
		return { x: W / 2, y: H * .5, size: loose, open: 1, alpha: s.is === '.fsx-formats' ? .95 : .55 };
	}
	function cubeNow( narrow, p, bandTop ) {
		var show = ease( .42, .7, p ) * ( band ? ease( .72, 1.02, bandTop ) : 1 );
		if ( ! cube || ! stops.length || show < .01 ) { return null; }
		var on = stops.filter( function ( s ) { return s.el.offsetHeight; } ), at = on.map( function ( s ) { var b = s.el.getBoundingClientRect(); return s.is === '.fsx-hero' ? b.bottom - H : b.top + b.height / 2 - H / 2; } ), n = 0, t, a, b, out = {};
		while ( n < on.length - 1 && at[ n + 1 ] <= 0 ) { n++; }
		a = stop( on[ n ], narrow );
		b = stop( on[ Math.min( n + 1, on.length - 1 ) ], narrow );
		t = n < on.length - 1 ? ease( n ? .15 : .05, n ? .85 : .6, -at[ n ] / Math.max( 1, at[ n + 1 ] - at[ n ] ) ) : 0;
		Object.keys( a ).forEach( function ( k ) { out[ k ] = a[ k ] + ( b[ k ] - a[ k ] ) * t; } );
		/* The cube comes apart and closes again on its way from the magazines to the next section. */
		if ( n === 0 && ! a.open && ! b.open ) { out.open = Math.sin( Math.PI * t ); }
		out.alpha *= show;
		return out;
	}

	/* ---------- Drawing ---------- */
	var band = document.querySelector( '.fsx-band' );
	var look = [ 0, 0 ], want = [ 0, 0 ], start = 0, last = 0, clock = 0, lost = false, raf = 0, slow = 0, count = COUNT;
	function ease( a, b, x ) { x = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ); return x * x * ( 3 - 2 * x ); }
	function use( prog, buf, stride, attrs ) {
		gl.useProgram( prog.p );
		gl.bindBuffer( gl.ARRAY_BUFFER, buf );
		for ( var n = 0; n < 4; n++ ) { gl.disableVertexAttribArray( n ); }
		attrs.forEach( function ( a ) {
			var loc = gl.getAttribLocation( prog.p, a[ 0 ] );
			gl.enableVertexAttribArray( loc );
			gl.vertexAttribPointer( loc, a[ 1 ], gl.FLOAT, false, stride, a[ 2 ] );
		} );
	}
	function frame( now ) {
		raf = 0;
		if ( lost || document.hidden ) { last = 0; return; }
		start = start || now;
		var dt = last ? now - last : 16;
		last = now;
		clock += Math.min( dt, 50 ) / 1000;
		/* Slow devices: draw fewer pixels and particles instead of stuttering. */
		slow = dt > 30 ? slow + 1 : Math.max( 0, slow - 1 );
		if ( slow > 45 && scale > .55 && ! /[?&]force3d/.test( location.search ) ) { scale *= .8; count = Math.round( count * .8 ); slow = 0; layout(); }

		var box = hero.getBoundingClientRect();
		var p = Math.min( 1, Math.max( 0, -box.top / Math.max( 1, box.height - stage.clientHeight ) ) );
		var morph = ease( .08, .74, p ), names = ease( .6, .76, p ), shown = 1 - ease( .04, .24, p );
		/* How far the hero has scrolled away, in screens, and how close the closing band is. */
		var gone = Math.max( 0, 1 - box.bottom / H );
		var field = ease( .1, .95, gone );
		var end = band ? ease( .05, .8, 1 - band.getBoundingClientRect().top / H ) : 0;
		stage.style.setProperty( '--copy', shown );
		stage.style.setProperty( '--names', names );
		stage.classList.toggle( 'is-open', shown < .02 );
		stage.classList.toggle( 'is-named', names > .02 );
		look[ 0 ] += ( want[ 0 ] - look[ 0 ] ) * .04;
		look[ 1 ] += ( want[ 1 ] - look[ 1 ] ) * .04;

		var narrow = W <= 720, intro = ease( 0, 1900, now - start );
		[ sky, land, dust ].forEach( function ( s ) {
			gl.useProgram( s.p );
			gl.uniform1f( s.u.uTime, clock );
			gl.uniform1f( s.u.uAspect, W / H );
			gl.uniform1f( s.u.uIntro, .25 + .75 * intro );
			gl.uniform1f( s.u.uMorph, s === dust ? morph : morph * ( 1 - end ) );
			gl.uniform1f( s.u.uHorizon, narrow ? .3 : .22 );
			gl.uniform1f( s.u.uSun, ( narrow ? .25 : .42 ) * ( 1 - end ) );
			gl.uniform2f( s.u.uLook, look[ 0 ], look[ 1 ] );
		} );
		gl.viewport( 0, 0, canvas.width, canvas.height );
		gl.clear( gl.DEPTH_BUFFER_BIT );
		gl.disable( gl.BLEND );
		gl.disable( gl.DEPTH_TEST );
		use( sky, quadBuf, 0, [ [ 'aUv', 2, 0 ] ] );
		gl.drawArrays( gl.TRIANGLE_STRIP, 0, 4 );
		gl.enable( gl.DEPTH_TEST );
		gl.depthMask( true );
		if ( morph < .99 || end > .01 ) {
			use( land, gridBuf, 0, [ [ 'aUv', 2, 0 ] ] );
			gl.drawElements( gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0 );
		}
		gl.depthMask( false );
		gl.enable( gl.BLEND );
		gl.blendFunc( gl.ONE, gl.ONE );
		use( dust, dustBuf, 52, [ [ 'aUv', 2, 0 ], [ 'aRnd', 4, 8 ], [ 'aTo', 3, 24 ], [ 'aMark', 4, 36 ] ] );
		var stageTop = stage.getBoundingClientRect().top;
		gl.uniform3f( dust.u.uHub, hub.x / W * 2 - 1, 1 - ( hub.y + stageTop ) / H * 2, hub.size * 1.15 );
		gl.uniform2f( dust.u.uPx, W / 2, H / 2 );
		gl.uniform1f( dust.u.uField, field );
		gl.uniform1f( dust.u.uEnd, end );
		gl.uniform1f( dust.u.uScroll, scrollY / H );
		gl.uniform2f( dust.u.uMark, 0, narrow ? .5 : .56 );
		gl.uniform1f( dust.u.uMarkSize, traced ? ( narrow ? .86 : Math.min( .72, 640 / W * 2 ) ) : 0 );
		gl.uniform1f( dust.u.uDpr, dpr );
		gl.drawArrays( gl.POINTS, 0, count );
		var now3d = cubeNow( narrow, p, band ? band.getBoundingClientRect().top / H : 2 );
		if ( now3d ) { cube.draw( now3d, W, H, clock, look ); }
		if ( cube && names > .01 && box.bottom > 0 ) { cube.drawWire( names, W, H, stageTop, clock ); }
		gl.depthMask( true );
		go();
	}
	function go() { raf = raf || requestAnimationFrame( frame ); }

	layout();
	addEventListener( 'resize', layout );
	addEventListener( 'pointermove', function ( e ) {
		if ( e.pointerType === 'mouse' ) { want = [ e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2 ]; }
	}, { passive: true } );
	document.addEventListener( 'visibilitychange', go );
	canvas.addEventListener( 'webglcontextlost', function () {
		/* Back to the image hero. */
		hero.insertBefore( copy, stage );
		stage.remove();
		lost = true;
		canvas.remove();
		hero.classList.remove( 'is-3d' );
		if ( listTitle ) { mark.remove(); listTitle.id = 'publications'; }
		document.documentElement.classList.remove( 'has-fsx-3d' );
	} );
	go();
}() );
