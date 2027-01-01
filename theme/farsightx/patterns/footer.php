<?php
/**
 * Title: Footer
 * Slug: farsightx/footer
 * Categories: farsightx
 * Inserter: no
 */
?>
<!-- wp:group {"className":"fsx-footer","style":{"spacing":{"padding":{"top":"var:preset|spacing|60","bottom":"var:preset|spacing|40"}}},"layout":{"type":"constrained"}} -->
<div class="wp-block-group fsx-footer" style="padding-top:var(--wp--preset--spacing--60);padding-bottom:var(--wp--preset--spacing--40)"><!-- wp:html -->
<div class="fsx-foot alignwide">
<div class="fsx-foot__about">
<a class="fsx-logo" href="<?php echo esc_url( home_url( '/' ) ); ?>"><img src="<?php echo esc_url( get_theme_file_uri( 'assets/images/logo.svg' ) ); ?>" alt="FarSightX home" width="165" height="22"></a>
<p>We own and publish specialist digital magazines. <br>Advertise in one title or across the whole group.</p>
</div>
<nav class="fsx-foot__menu" aria-labelledby="fsx-foot-links">
<h2 id="fsx-foot-links">Quick links</h2>
<ul role="list">
<li><a href="<?php echo esc_url( home_url( '/' ) ); ?>">Home</a></li>
<li><a href="<?php echo esc_url( home_url( '/about/' ) ); ?>">About</a></li>
<li><a href="<?php echo esc_url( home_url( '/advertise/' ) ); ?>">Advertise</a></li>
<li><a href="<?php echo esc_url( home_url( '/publications/' ) ); ?>">All publications</a></li>
<li><a href="<?php echo esc_url( home_url( '/advertise/#enquiry' ) ); ?>">Start an enquiry</a></li>
</ul>
</nav>
<?php
// Follows wp-admin > Publications, so a new or removed magazine updates here by itself.
$farsightx_titles = function_exists( 'fsx_get_publications' ) ? fsx_get_publications() : array();
if ( $farsightx_titles ) :
	?>
<nav class="fsx-foot__menu fsx-foot__menu--titles" aria-labelledby="fsx-foot-titles">
<h2 id="fsx-foot-titles">Our publications</h2>
<ul role="list">
	<?php foreach ( $farsightx_titles as $farsightx_title ) : ?>
<li><a href="<?php echo esc_url( get_permalink( $farsightx_title ) ); ?>"><?php echo esc_html( get_the_title( $farsightx_title ) ); ?></a></li>
	<?php endforeach; ?>
</ul>
</nav>
<?php endif; ?>
</div>
<!-- /wp:html -->

<!-- wp:paragraph {"className":"alignwide fsx-foot__legal","textColor":"muted","fontSize":"small"} -->
<p class="alignwide fsx-foot__legal has-muted-color has-text-color has-small-font-size">© <?php echo esc_html( wp_date( 'Y' ) ); ?> Ranks On Fire LLC. FarSightX Media Group is operated by Ranks On Fire LLC, Lewes, Delaware, USA.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->
