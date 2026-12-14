from django.db import models


class ClubLevel(models.Model):
    """Companions-club tier reached by points from paid orders."""
    name = models.CharField(max_length=40)
    min_points = models.PositiveIntegerField(unique=True)
    perks = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ['min_points']

    def __str__(self):
        return self.name
