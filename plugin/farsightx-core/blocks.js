/* Editor side of the FarSightX blocks. The server renders them, so the editor shows a live preview. */
( function ( blocks, el, editor, ServerSideRender ) {
	var titles = {
		publications: 'Publications',
		'publication-cover': 'Publication cover',
		'publication-facts': 'Publication advertising details',
		'enquiry-form': 'Advertising enquiry form',
		horizon: 'Horizon artwork',
	};
	Object.keys( titles ).forEach( function ( name ) {
		blocks.registerBlockType( 'farsightx/' + name, {
			apiVersion: 3,
			title: titles[ name ],
			category: 'widgets',
			icon: 'megaphone',
			usesContext: [ 'postId' ],
			attributes: { align: { type: 'string' } },
			supports: { align: [ 'wide', 'full' ], html: false },
			edit: function ( props ) {
				return el(
					'div',
					editor.useBlockProps( { inert: 'true' } ),
					el( ServerSideRender, {
						block: 'farsightx/' + name,
						attributes: props.attributes,
						urlQueryArgs: props.context.postId ? { post_id: props.context.postId } : {},
					} )
				);
			},
			save: function () {
				return null;
			},
		} );
	} );
} )( window.wp.blocks, window.wp.element.createElement, window.wp.blockEditor, window.wp.serverSideRender );
