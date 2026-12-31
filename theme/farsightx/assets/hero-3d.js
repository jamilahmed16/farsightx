/* FarSightX 3D hero: a horizon of gold particles that gathers into one light per publication on scroll. Plain WebGL, no library. */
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

	/* The names come from the publications list further down the page. */
	var pubs = [].slice.call( document.querySelectorAll( '.fsx-pub' ), 0, 16 ).map( function ( el ) {
		var link = el.querySelector( 'a' );
		return { name: link.textContent, url: link.href, live: ! el.closest( '.fsx-pubs--soon' ) };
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
			'vec3 c = NIGHT * .75 + mix(vec3(.74, .54, .15), vec3(1., .8, .4), clamp(g * .75, 0., 1.)) * (g * .56 + band) * mix(1., .1, uMorph) * uIntro;' +
			'c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.; gl_FragColor = vec4(c, 1.); }'
		);
		land = program(
			TERRAIN + 'attribute vec2 aUv; varying float vZ; varying vec2 vP; varying float vH; void main(){ vec2 g = ground(aUv); float h = height(g); vec4 c = project(vec3(g.x, h - uMorph * uMorph * g.y * 1.1 - .012 * g.y * .4, g.y)); vZ = g.y; vH = h; vP = c.xy / c.w; gl_Position = c; }',
			'precision highp float; varying float vZ, vH; varying vec2 vP; uniform float uAspect, uMorph, uSun;' + SUN +
			'void main(){ float fog = smoothstep(7., 52., vZ); float s = exp(-abs(vP.x - uSun) * uAspect * .75); vec3 c = mix(NIGHT * .62, mix(NIGHT, GOLD, .10 + .42 * s), fog * fog * .8); gl_FragColor = vec4(mix(c, NIGHT * .75, uMorph), 1.); }'
		);
		dust = program(
			TERRAIN + [
				'attribute vec2 aUv; attribute vec4 aRnd; attribute vec3 aTo;',
				'uniform vec3 uPoint[16]; uniform vec2 uPx; uniform float uDpr, uSun; varying vec3 vC;', SUN,
				'void main(){',
				'  vec2 g = ground(aUv); float h = height(g), z = g.y;',
				'  float back = height(g + vec2(0., .02 + z * .03));',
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
				'  vec3 A = uPoint[int(aTo.x)], B = uPoint[int(aTo.y)]; float ang = aRnd.y * 6.2832 + uTime * (.12 + .5 * aRnd.z); float r = A.z * (.12 + pow(aRnd.z, 2.6) * 1.15);',
				'  vec2 orb = A.xy + vec2(cos(ang), sin(ang) * (.62 + .38 * sin(aRnd.x * 40.))) * r / uPx;',
				'  float along = fract(aRnd.z + uTime * .012); vec2 thread = mix(A.xy, B.xy, along) + vec2(0., .05 * sin(along * 3.1416) ) + (vec2(aRnd.y, aRnd.x) - .5) * 5. / uPx;',
				'  vec2 b = mix(orb, thread, aTo.z);',
				'  vec2 bend = vec2(sin(aRnd.y * 6.28), cos(aRnd.x * 6.28)) * .22 * sin(m * 3.1416);',
				'  vec2 pos = mix(a, b, m) + bend;',
				'  float glow = smoothstep(.09, .0, abs(fract(along * 1. - uTime * .16 + aTo.x * .37) - .5));',
				'  vec3 lit = mix(mix(GOLD, HOT, pow(1. - aRnd.z, 2.)) * (.16 + .5 * step(20., A.z)*.35 + .22 * pow(1. - aRnd.z, 3.)), GOLD * .20 + HOT * glow * .7, aTo.z);',
				'  col = mix(col, lit, m) * mix(1., .28, stay * uMorph); size = mix(size, mix(1.9, 1.25, aTo.z) + glow * aTo.z, m);',
				'  gl_Position = vec4(pos, mix(clamp(c.z / c.w, -1., 1.), -.9, step(.02, m)), 1.); gl_PointSize = size * uDpr * 1.6; vC = col * uIntro;',
				'}',
			].join( '\n' ),
			'precision mediump float; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 3.2) * step(d, 1.); gl_FragColor = vec4(vC * a, 1.); }'
		);
	} catch ( e ) {
		window.console && console.warn( e.message );
		return;
	}

	/* ---------- Page structure ---------- */
	var stage = document.createElement( 'div' );
	stage.className = 'fsx-stage';
	hero.classList.add( 'is-3d' );
	hero.insertBefore( stage, copy );
	stage.appendChild( canvas );
	stage.appendChild( copy );
	var points = document.createElement( 'div' );
	points.className = 'fsx-points';
	points.innerHTML = '<p class="fsx-points__title"></p><ul role="list"></ul>';
	var words = [ 'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten' ];
	points.firstChild.textContent = ( words[ pubs.length ] || pubs.length ) + ' magazines. One group.';
	pubs.forEach( function ( pub ) {
		var li = document.createElement( 'li' );
		var a = document.createElement( 'a' );
		var s = document.createElement( 'small' );
		a.href = pub.url;
		a.textContent = pub.name;
		s.textContent = pub.live ? 'Live now' : 'Launching soon';
		a.appendChild( s );
		li.className = pub.live ? 'is-live' : '';
		li.appendChild( a );
		points.lastChild.appendChild( li );
		pub.li = li;
	} );
	stage.appendChild( points );

	/* ---------- Geometry ---------- */
	var small = Math.min( innerWidth, innerHeight ) < 700;
	/* Lines of light join neighbours, but never run through a name. */
	function joined( n ) {
		var next = pubs[ n + 1 ], first = pubs.filter( function ( p ) { return p.live; } ).length;
		return next && next.live === pubs[ n ].live && ( ! small || ( pubs[ n ].live ? n : n - first ) % 2 === 0 );
	}
	var COUNT = small ? 34000 : 90000;
	var data = new Float32Array( COUNT * 9 );
	var i, j;
	for ( i = 0; i < COUNT; i++ ) {
		var to = i % pubs.length;
		data.set( [ Math.random(), Math.random(), Math.random(), Math.random(), Math.random(), Math.random(), to, ( to + 1 ) % pubs.length, Math.random() < .2 && joined( to ) ? 1 : 0 ], i * 9 );
	}
	var dustBuf = gl.createBuffer();
	gl.bindBuffer( gl.ARRAY_BUFFER, dustBuf );
	gl.bufferData( gl.ARRAY_BUFFER, data, gl.STATIC_DRAW );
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
	var W, H, dpr, scale = 1, target = new Float32Array( 48 );
	function layout() {
		W = stage.clientWidth;
		H = stage.clientHeight;
		dpr = Math.min( devicePixelRatio || 1, 1.75 ) * scale;
		canvas.width = Math.round( W * dpr );
		canvas.height = Math.round( H * dpr );
		var live = pubs.filter( function ( p ) { return p.live; } ), soon = pubs.filter( function ( p ) { return ! p.live; } );
		var narrow = W <= 720;
		function put( p, x, y, w, above ) {
			p.li.classList.toggle( 'is-above', !! above );
			p.li.style.cssText = '--x:' + x * 100 + '%;--y:' + y * 100 + '%;--w:' + w + 'px';
			var n = pubs.indexOf( p );
			target.set( [ x * 2 - 1, 1 - y * 2, ( p.live ? 30 : 17 ) * ( narrow ? .62 : 1 ) ], n * 3 );
		}
		live.forEach( function ( p, n ) {
			var x = ( n + 1 ) / ( live.length + 1 );
			put( p, narrow ? ( n + .5 ) / live.length : .5 + ( x - .5 ) * .95, narrow ? .27 : .34, narrow ? W / live.length - 24 : 300 );
		} );
		soon.forEach( function ( p, n ) {
			if ( narrow ) {
				put( p, n % 2 ? .75 : .25, .43 + Math.floor( n / 2 ) * ( .52 / Math.ceil( soon.length / 2 ) ), W / 2 - 24 );
				return;
			}
			var x = soon.length > 1 ? n / ( soon.length - 1 ) : .5;
			put( p, .09 + x * .82, .68 + ( n % 2 ? .1 : 0 ) + Math.pow( x * 2 - 1, 2 ) * .03, Math.min( 210, W * .82 / soon.length * 1.8 ), n % 2 === 0 );
		} );
	}

	/* ---------- Drawing ---------- */
	var look = [ 0, 0 ], want = [ 0, 0 ], start = 0, last = 0, clock = 0, seen = true, raf = 0, slow = 0, count = COUNT;
	function ease( a, b, x ) { x = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ); return x * x * ( 3 - 2 * x ); }
	function use( prog, buf, stride, attrs ) {
		gl.useProgram( prog.p );
		gl.bindBuffer( gl.ARRAY_BUFFER, buf );
		for ( var n = 0; n < 3; n++ ) { gl.disableVertexAttribArray( n ); }
		attrs.forEach( function ( a ) {
			var loc = gl.getAttribLocation( prog.p, a[ 0 ] );
			gl.enableVertexAttribArray( loc );
			gl.vertexAttribPointer( loc, a[ 1 ], gl.FLOAT, false, stride, a[ 2 ] );
		} );
	}
	function frame( now ) {
		raf = 0;
		if ( ! seen || document.hidden ) { last = 0; return; }
		start = start || now;
		var dt = last ? now - last : 16;
		last = now;
		clock += Math.min( dt, 50 ) / 1000;
		/* Slow devices: draw fewer pixels and particles instead of stuttering. */
		slow = dt > 30 ? slow + 1 : Math.max( 0, slow - 1 );
		if ( slow > 45 && scale > .55 && ! /[?&]force3d/.test( location.search ) ) { scale *= .8; count = Math.round( count * .8 ); slow = 0; layout(); }

		var box = hero.getBoundingClientRect();
		var p = Math.min( 1, Math.max( 0, -box.top / Math.max( 1, box.height - H ) ) );
		var morph = ease( .08, .74, p ), names = ease( .6, .76, p ), shown = 1 - ease( .04, .24, p );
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
			gl.uniform1f( s.u.uMorph, morph );
			gl.uniform1f( s.u.uHorizon, narrow ? .3 : .22 );
			gl.uniform1f( s.u.uSun, narrow ? .25 : .42 );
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
		if ( morph < .99 ) {
			use( land, gridBuf, 0, [ [ 'aUv', 2, 0 ] ] );
			gl.drawElements( gl.TRIANGLES, tris.length, gl.UNSIGNED_SHORT, 0 );
		}
		gl.depthMask( false );
		gl.enable( gl.BLEND );
		gl.blendFunc( gl.ONE, gl.ONE );
		use( dust, dustBuf, 36, [ [ 'aUv', 2, 0 ], [ 'aRnd', 4, 8 ], [ 'aTo', 3, 24 ] ] );
		gl.uniform3fv( dust.u.uPoint, target );
		gl.uniform2f( dust.u.uPx, W / 2, H / 2 );
		gl.uniform1f( dust.u.uDpr, dpr );
		gl.drawArrays( gl.POINTS, 0, count );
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
	new IntersectionObserver( function ( e ) { seen = e[ 0 ].isIntersecting; go(); } ).observe( hero );
	canvas.addEventListener( 'webglcontextlost', function () {
		/* Back to the image hero. */
		hero.insertBefore( copy, stage );
		stage.remove();
		seen = false;
		hero.classList.remove( 'is-3d' );
	} );
	go();
}() );
