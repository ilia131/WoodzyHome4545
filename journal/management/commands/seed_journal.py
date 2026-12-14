from django.core.management.base import BaseCommand

from journal.models import Article

# Starter posts from the storefront design. They are drafts unless --publish is given; review the text first.
ARTICLES = [
    {
        "slug": "coffee-table-size-guide",
        "tag": "راهنمای خرید",
        "image_alt": "راهنمای انتخاب میز جلو مبلی",
        "title": "چطور ابعاد مناسب میز جلو مبلی را انتخاب کنیم؟",
        "excerpt": "نسبت طلایی فاصله میز تا نشیمن و انتخاب فرم گرد یا مستطیل در فضاهای کوچک.",
        "body": "## قاعده‌ی دوسوم\n\nطول میز جلو مبلی معمولاً حدود دوسوم طول مبل اصلی است. این نسبت هم دسترسی راحت می‌دهد و هم فضا را شلوغ نمی‌کند.\n\n## فاصله‌ی راحت\n\nبین میز و مبل حدود ۳۵ تا ۴۵ سانتی‌متر فاصله بگذارید تا هم دست به میز برسد و هم رفت‌وآمد آسان باشد.\n\n## گرد یا مستطیل؟\n\nدر فضاهای کوچک یا خانه‌های دارای کودک، میز گرد گوشه‌ی تیز ندارد و عبور را راحت‌تر می‌کند؛ در نشیمن‌های بزرگ‌تر، مستطیل چیدمان منظم‌تری می‌دهد."
    },
    {
        "slug": "beech-oak-walnut",
        "tag": "متریال‌شناسی",
        "image_alt": "تفاوت چوب راش و بلوط",
        "title": "مقایسه چوب راش، بلوط و گردو برای مبلمان مدرن",
        "excerpt": "بررسی دوام، گره‌های چوب و مقاومت هر گونه در برابر رطوبت و خط‌وخش.",
        "body": "## راش\n\nرنگ روشن و بافت یکدست دارد و برای طرح‌های مینیمال و رنگ‌پذیری عالی انتخاب خوبی است.\n\n## بلوط\n\nالیاف مشخص و استحکام بالا دارد و برای میزهای پرمصرف مانند ناهارخوری مناسب است.\n\n## گردو\n\nرنگ تیره و گرم و طرح الیاف چشم‌نواز دارد؛ معمولاً گران‌تر است و برای قطعات شاخص انتخاب می‌شود."
    },
    {
        "slug": "entryway-console-lighting",
        "tag": "ایده چیدمان",
        "image_alt": "چیدمان ورودی خانه",
        "title": "اصول نورپردازی و چیدمان کنسول در ورودی آپارتمان",
        "excerpt": "استفاده از آینه‌های قدی و اکسسوری‌های سرامیکی برای بزرگ‌تر نشان دادن فضا.",
        "body": "## آینه کنار نور\n\nآینه را در برابر یا کنار منبع نور قرار دهید تا نور در فضا پخش شود.\n\n## کم و حساب‌شده\n\nروی کنسول سه عنصر بیشتر نچینید: یک چراغ، یک گلدان یا اکسسوری و یک سینی برای کلید."
    }
]


class Command(BaseCommand):
    help = 'Create the starter journal articles from the design (as drafts by default). Existing slugs are kept.'

    def add_arguments(self, parser):
        parser.add_argument('--publish', action='store_true', help='Publish the created articles immediately.')

    def handle(self, *args, publish=False, **options):
        created = 0
        for data in ARTICLES:
            _, made = Article.objects.get_or_create(slug=data['slug'], defaults={**data, 'is_published': publish})
            created += made
        self.stdout.write(f'{created} article(s) created.')
