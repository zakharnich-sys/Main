// Run with examples/deep. The .keep file preserves this directory in Git.
mv todo.txt renamed.txt
mv renamed.txt /projects/docs
mv /projects/media /media
mv /projects/docs/empty/.keep /saved.txt
rmdir /projects/docs/empty
find /
mv /media /media/inside
mv /media /projects/docs/renamed.txt
mv /missing /new
mv / /
mv /media /missing/new
mv /media
rmdir /projects
rmdir /saved.txt
rmdir /missing
rmdir /
cd /media
mv /media /assets
rmdir .
rmdir a b
rmdir
cd /
exit
