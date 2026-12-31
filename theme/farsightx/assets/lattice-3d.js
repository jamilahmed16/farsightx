/*
 * A gold glass cube with light running along circuit lines inside it.
 * hero-3d.js draws it between the hero and the closing band. Open 0 is a cube, open 1 is a loose lattice.
 */
window.fsxLattice = function ( gl, program, small ) {
	/* The same layout on every visit. */
	var seed = 11;
	function rnd() { seed = ( seed * 16807 ) % 2147483647; return seed / 2147483647; }

	var lines = program(
		[
			'precision highp float;',
			'attribute vec3 aA, aB, aMove; attribute vec4 aShape, aPath;',
			'uniform vec3 uRow0, uRow1, uRow2; uniform vec2 uCenter, uPx; uniform float uSize, uOpen, uTime;',
			'varying vec2 vAt; varying float vLen, vWide, vKind, vNear, vRun; varying vec4 vPath;',
			'vec3 place(vec3 p){ p = p * (1. + uOpen * .35) + aMove * uOpen; p = vec3(dot(uRow0, p), dot(uRow1, p), dot(uRow2, p)); float d = 4.2 / max(1., 4.2 - p.z); return vec3(p.xy * d * uSize, p.z); }',
			'void main(){',
			'  vec3 a = place(aA), b = place(aB); vec2 along = b.xy - a.xy; float len = length(along); vec2 dir = len > .01 ? along / len : vec2(1., 0.); vec2 side = vec2(-dir.y, dir.x);',
			'  float wide = aShape.w > 2.5 ? uSize * aShape.z : aShape.z; float end = aShape.y;',
			'  vec2 at = mix(a.xy, b.xy, end) + side * aShape.x * wide + dir * (end * 2. - 1.) * wide;',
			'  vAt = vec2(end * len + (end * 2. - 1.) * wide, aShape.x * wide); vLen = len; vWide = wide; vKind = aShape.w; vNear = clamp(mix(a.z, b.z, end) * .32 + .62, .22, 1.); vPath = aPath;',
			/* One signal per line: where its head is now. */
			'  vRun = fract(uTime * (.10 + .10 * fract(aPath.z * 7.3)) + aPath.z) * (aPath.w + 1.6);',
			'  gl_Position = vec4(uCenter + at / uPx, 0., 1.);',
			'}',
		].join( '\n' ),
		[
			'precision highp float;',
			'varying vec2 vAt; varying float vLen, vWide, vKind, vNear, vRun; varying vec4 vPath; uniform float uOpen, uAlpha, uTime;',
			'const vec3 GOLD = vec3(.80, .56, .18); const vec3 HOT = vec3(1., .86, .60);',
			'void main(){',
			'  float x = clamp(vAt.x, 0., vLen); float d = length(vec2(vAt.x - x, vAt.y)); float rim = smoothstep(vWide, vWide * .55, d); vec3 c;',
			'  if (vKind > 2.5) { float r = d / vWide; c = GOLD * .30 * exp(-r * r * 4.5) * rim * (1. - uOpen * .45); }',
			'  else if (vKind > 1.5) { float t = .55 + .45 * sin(uTime * (.8 + vPath.z) + vPath.z * 40.); c = mix(GOLD, HOT, vPath.y) * (exp(-d * d / (vWide * vWide) * 22.) + .22 * exp(-d / vWide * 4.)) * rim * t * vNear * vPath.x; }',
			'  else {',
			'    float core = smoothstep(1.25, .25, d), halo = exp(-d * .42);',
			'    float s = mix(vPath.x, vPath.y, vLen > .01 ? x / vLen : 0.); float behind = vRun - s; float pulse = smoothstep(-.02, .03, behind) * exp(-max(behind, 0.) * 4.2);',
			'    float base = vKind < .5 ? mix(.62, .16, uOpen) : mix(.20, .26, uOpen);',
			'    c = GOLD * base * (core + halo * (vKind < .5 ? .34 : .10)) + HOT * pulse * (core * 1.1 + halo * .6); c *= rim * vNear;',
			'  }',
			'  gl_FragColor = vec4(c * uAlpha, 1.);',
			'}',
		].join( '\n' )
	);
	var glass = program(
		[
			'precision highp float; attribute vec3 aA, aB; attribute vec2 aAt;',
			'uniform vec3 uRow0, uRow1, uRow2; uniform vec2 uCenter, uPx; uniform float uSize, uOpen; varying vec2 vAt; varying float vName, vNear;',
			'void main(){ vec3 p = aA * (1. + uOpen * .35); p = vec3(dot(uRow0, p), dot(uRow1, p), dot(uRow2, p)); float d = 4.2 / max(1., 4.2 - p.z); vAt = aAt; vName = aB.x; vNear = clamp(p.z * .3 + .65, .25, 1.);',
			'gl_Position = vec4(uCenter + p.xy * d * uSize / uPx, 0., 1.); }',
		].join( '\n' ),
		[
			'precision highp float; varying vec2 vAt; varying float vName, vNear; uniform float uOpen, uAlpha, uHasName; uniform sampler2D uName;',
			'void main(){ vec2 q = abs(vAt); float e = max(q.x, q.y); vec3 c = vec3(.80, .56, .18) * (.055 + .22 * pow(e, 9.) + .05 * (1. - q.y));',
			'vec2 t = vec2(vAt.x / 1.5 + .5, .5 - vAt.y / .375); if (vName > .5 && uHasName > .5 && t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { c += texture2D(uName, t).rgb * texture2D(uName, t).a * .62; }',
			'gl_FragColor = vec4(c * vNear * uAlpha * (1. - smoothstep(0., .2, uOpen)), 1.); }',
		].join( '\n' )
	);

	/* ---------- Geometry: one flat strip per line, dot or glow ---------- */
	var verts = [], wireBuffer = gl.createBuffer(), wireCount = 0;
	function strip( a, b, move, wide, kind, path ) {
		[ [ -1, 0 ], [ 1, 0 ], [ -1, 1 ], [ -1, 1 ], [ 1, 0 ], [ 1, 1 ] ].forEach( function ( c ) {
			verts.push.apply( verts, a.concat( b, move, [ c[ 0 ], c[ 1 ], wide, kind ], path ) );
		} );
	}
	function point( axis, depth, u, v ) {
		var p = [ 0, 0, 0 ];
		p[ axis ] = depth;
		p[ ( axis + 1 ) % 3 ] = u;
		p[ ( axis + 2 ) % 3 ] = v;
		return p;
	}
	var axis, i, j;
	strip( [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], 2.7, 3, [ 0, 0, 0, 0 ] );
	for ( axis = 0; axis < 3; axis++ ) {
		[ [ -1, -1 ], [ -1, 1 ], [ 1, -1 ], [ 1, 1 ] ].forEach( function ( c ) {
			var mid = point( axis, 0, c[ 0 ], c[ 1 ] );
			strip( point( axis, -1, c[ 0 ], c[ 1 ] ), point( axis, 1, c[ 0 ], c[ 1 ] ), mid.map( function ( n ) { return n * .45; } ), 15, 0, [ 0, 2, rnd(), 2 ] );
		} );
		( small ? [ -1.1, -.45, .3, 1 ] : [ -1.14, -.72, -.3, .15, .6, 1.1 ] ).forEach( function ( depth ) {
			for ( i = 0; i < 3; i++ ) {
				/* Right-angle turns on a grid, like a circuit board. */
				var at = [ Math.round( rnd() * 9 - 4.5 ) / 5, Math.round( rnd() * 9 - 4.5 ) / 5 ], turn = rnd() < .5 ? 0 : 1, all = [ at.slice() ], total = 0;
				for ( j = 3 + Math.floor( rnd() * 3 ); j > 0; j-- ) {
					var step = ( 1 + Math.floor( rnd() * 5 ) ) / 5, to = at[ turn ] + ( rnd() < .5 ? -step : step );
					to = Math.abs( to ) > 1 ? at[ turn ] - Math.sign( to ) * step : to;
					at[ turn ] = Math.max( -1, Math.min( 1, to ) );
					all.push( at.slice() );
					turn = 1 - turn;
				}
				var sizes = all.slice( 1 ).map( function ( p, n ) { return Math.abs( p[ 0 ] - all[ n ][ 0 ] ) + Math.abs( p[ 1 ] - all[ n ][ 1 ] ); } );
				var length = sizes.reduce( function ( a, b ) { return a + b; }, 0 ), when = rnd(), move = point( axis, depth * ( .5 + rnd() * .7 ), ( rnd() - .5 ) * .9, ( rnd() - .5 ) * .9 );
				for ( j = 0; j < sizes.length; j++ ) {
					strip( point( axis, depth, all[ j ][ 0 ], all[ j ][ 1 ] ), point( axis, depth, all[ j + 1 ][ 0 ], all[ j + 1 ][ 1 ] ), move, 13, 1, [ total, total + sizes[ j ], when, length ] );
					total += sizes[ j ];
				}
				if ( i < 2 ) {
					var tip = point( axis, depth, all[ all.length - 1 ][ 0 ], all[ all.length - 1 ][ 1 ] );
					strip( tip, tip, move, 7.65, 2, [ .9, .5, rnd(), 0 ] );
				}
			}
		} );
	}
	for ( i = 0; i < ( small ? 94 : 272 ); i++ ) {
		var p = [ rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1 ];
		strip( p, p, p.map( function ( n ) { return n * ( .4 + rnd() * 1.3 ); } ), 2.1 + Math.pow( rnd(), 5 ) * 7.65, 2, [ .75, rnd(), rnd(), 0 ] );
	}
	var count = verts.length / 17, buffer = gl.createBuffer(), sides = [], sideBuffer = gl.createBuffer();
	gl.bindBuffer( gl.ARRAY_BUFFER, buffer );
	gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( verts ), gl.STATIC_DRAW );
	for ( axis = 0; axis < 3; axis++ ) {
		[ -1, 1 ].forEach( function ( d ) {
			[ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ -1, 1 ], [ 1, -1 ], [ 1, 1 ] ].forEach( function ( c ) {
				/* The name reads the right way round from the front. */
				sides.push.apply( sides, point( axis, d, c[ 0 ], c[ 1 ] ).concat( [ axis === 2 && d > 0 ? 1 : 0, 0, 0 ], c ) );
			} );
		} );
	}
	gl.bindBuffer( gl.ARRAY_BUFFER, sideBuffer );
	gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( sides ), gl.STATIC_DRAW );

	var name = null;
	function bind( prog, buf, stride, attrs ) {
		gl.useProgram( prog.p );
		gl.bindBuffer( gl.ARRAY_BUFFER, buf );
		attrs.forEach( function ( a ) {
			a[ 3 ] = gl.getAttribLocation( prog.p, a[ 0 ] );
			gl.enableVertexAttribArray( a[ 3 ] );
			gl.vertexAttribPointer( a[ 3 ], a[ 1 ], gl.FLOAT, false, stride * 4, a[ 2 ] * 4 );
		} );
		return attrs;
	}
	function free( attrs ) { attrs.forEach( function ( a ) { gl.disableVertexAttribArray( a[ 3 ] ); } ); }

	return {
		/* The logo, shown on the front of the cube. */
		name: function ( img ) {
			var c = document.createElement( 'canvas' ), h;
			c.width = 1024;
			c.height = 256;
			h = 960 * img.naturalHeight / img.naturalWidth;
			c.getContext( '2d' ).drawImage( img, 32, 128 - h / 2, 960, h );
			name = gl.createTexture();
			gl.bindTexture( gl.TEXTURE_2D, name );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR );
		},
		/* Lines in CSS pixels from the cube to the magazines: each is a list of [ x, y ] corners. */
		wire: function ( paths ) {
			verts = [];
			paths.forEach( function ( path, n ) {
				var total = 0, when = ( n * .381966 ) % 1, sizes = path.slice( 1 ).map( function ( p, k ) { return ( Math.abs( p[ 0 ] - path[ k ][ 0 ] ) + Math.abs( p[ 1 ] - path[ k ][ 1 ] ) ) / 170; } );
				var length = sizes.reduce( function ( a, b ) { return a + b; }, 0 ), end = path[ path.length - 1 ];
				sizes.forEach( function ( size, k ) {
					strip( [ path[ k ][ 0 ], -path[ k ][ 1 ], 0 ], [ path[ k + 1 ][ 0 ], -path[ k + 1 ][ 1 ], 0 ], [ 0, 0, 0 ], 13, 1, [ total, total + size, when, length ] );
					total += size;
				} );
				strip( [ end[ 0 ], -end[ 1 ], 0 ], [ end[ 0 ], -end[ 1 ], 0 ], [ 0, 0, 0 ], 11, 2, [ 1, .7, when, 0 ] );
			} );
			wireCount = verts.length / 17;
			gl.bindBuffer( gl.ARRAY_BUFFER, wireBuffer );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( verts ), gl.STATIC_DRAW );
		},
		drawWire: function ( alpha, W, H, top, time ) {
			gl.disable( gl.DEPTH_TEST );
			gl.useProgram( lines.p );
			gl.uniform3f( lines.u.uRow0, 1, 0, 0 );
			gl.uniform3f( lines.u.uRow1, 0, 1, 0 );
			gl.uniform3f( lines.u.uRow2, 0, 0, 1 );
			gl.uniform2f( lines.u.uCenter, -1, 1 - top / H * 2 );
			gl.uniform2f( lines.u.uPx, W / 2, H / 2 );
			gl.uniform1f( lines.u.uSize, 1 );
			gl.uniform1f( lines.u.uOpen, 0 );
			gl.uniform1f( lines.u.uAlpha, alpha * 2 );
			gl.uniform1f( lines.u.uTime, time );
			var on = bind( lines, wireBuffer, 17, [ [ 'aA', 3, 0 ], [ 'aB', 3, 3 ], [ 'aMove', 3, 6 ], [ 'aShape', 4, 9 ], [ 'aPath', 4, 13 ] ] );
			gl.drawArrays( gl.TRIANGLES, 0, wireCount );
			free( on );
			gl.enable( gl.DEPTH_TEST );
		},
		/* s: x, y and size in CSS pixels, open 0 to 1, alpha 0 to 1. Expects additive blending. */
		draw: function ( s, W, H, time, look ) {
			var yaw = -.55 + Math.sin( time * .22 ) * .28 + s.open * .9 + look[ 0 ] * .22, pitch = .42 + Math.sin( time * .17 ) * .08 + s.open * .25 - look[ 1 ] * .14;
			var cy = Math.cos( yaw ), sy = Math.sin( yaw ), cp = Math.cos( pitch ), sp = Math.sin( pitch );
			gl.disable( gl.DEPTH_TEST );
			[ glass, lines ].forEach( function ( prog ) {
				gl.useProgram( prog.p );
				gl.uniform3f( prog.u.uRow0, cy, 0, sy );
				gl.uniform3f( prog.u.uRow1, sp * sy, cp, -sp * cy );
				gl.uniform3f( prog.u.uRow2, -cp * sy, sp, cp * cy );
				gl.uniform2f( prog.u.uCenter, s.x / W * 2 - 1, 1 - s.y / H * 2 );
				gl.uniform2f( prog.u.uPx, W / 2, H / 2 );
				gl.uniform1f( prog.u.uSize, s.size );
				gl.uniform1f( prog.u.uOpen, s.open );
				gl.uniform1f( prog.u.uAlpha, s.alpha );
				gl.uniform1f( prog.u.uTime, time );
			} );
			var on;
			if ( s.open < .2 ) {
				on = bind( glass, sideBuffer, 8, [ [ 'aA', 3, 0 ], [ 'aB', 3, 3 ], [ 'aAt', 2, 6 ] ] );
				gl.uniform1f( glass.u.uHasName, name ? 1 : 0 );
				gl.bindTexture( gl.TEXTURE_2D, name );
				gl.drawArrays( gl.TRIANGLES, 0, sides.length / 8 );
				free( on );
			}
			on = bind( lines, buffer, 17, [ [ 'aA', 3, 0 ], [ 'aB', 3, 3 ], [ 'aMove', 3, 6 ], [ 'aShape', 4, 9 ], [ 'aPath', 4, 13 ] ] );
			gl.drawArrays( gl.TRIANGLES, 0, count );
			free( on );
			gl.enable( gl.DEPTH_TEST );
		},
	};
};
