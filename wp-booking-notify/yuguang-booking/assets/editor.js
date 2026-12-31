( function ( blocks, element, blockEditor, ServerSideRender, config ) {
	var el = element.createElement;
	blocks.registerBlockType( 'yuguang-booking/form', {
		title: config.title,
		description: config.description,
		edit: function () {
			return el(
				'div',
				blockEditor.useBlockProps(),
				el( ServerSideRender, { block: 'yuguang-booking/form' } )
			);
		},
		save: function () {
			return null;
		}
	} );
} )(
	window.wp.blocks,
	window.wp.element,
	window.wp.blockEditor,
	window.wp.serverSideRender,
	window.ygbkEditor
);
