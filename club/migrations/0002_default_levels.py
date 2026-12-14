from django.db import migrations

# Starting tiers from the storefront design; staff can rename or change them in the admin.
LEVELS = [
    ('برنزی', 0, 'کد تخفیف اولین سفارش'),
    ('نقره‌ای', 200, 'مشاوره سه‌بعدی رایگان'),
    ('طلایی', 600, 'اولویت ساخت کارگاهی'),
]


def create(apps, schema_editor):
    ClubLevel = apps.get_model('club', 'ClubLevel')
    for name, points, perks in LEVELS:
        ClubLevel.objects.get_or_create(min_points=points, defaults={'name': name, 'perks': perks})


class Migration(migrations.Migration):
    dependencies = [('club', '0001_initial')]
    operations = [migrations.RunPython(create, migrations.RunPython.noop)]
