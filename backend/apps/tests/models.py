from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination
from apps.syllabus.models import Subject, MainTopic, SubTopic

User = get_user_model()


class TestType(TimeStampedUUIDModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="test_types")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    default_duration_minutes = models.PositiveIntegerField(default=60)
    default_total_marks = models.DecimalField(max_digits=7, decimal_places=2, default=100)
    default_question_count = models.PositiveIntegerField(default=50)
    default_negative_marking = models.DecimalField(max_digits=5, decimal_places=2, default=0.33)
    default_pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=40)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "test_types"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["user", "name"], name="unique_test_type_per_user"),
        ]

    def __str__(self):
        return self.name


class Test(TimeStampedUUIDModel):
    MODE_CHOICES = [
        ("online_mcq", "Online MCQ Test"),
        ("manual_offline", "Manual/Offline Test"),
    ]
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("scheduled", "Scheduled"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="tests")
    test_type = models.ForeignKey(TestType, on_delete=models.PROTECT, related_name="tests")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="tests")
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True, related_name="tests")
    main_topic = models.ForeignKey(MainTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="tests")
    related_subtopics = models.ManyToManyField(SubTopic, blank=True, related_name="tests")

    name = models.CharField(max_length=255)
    test_date = models.DateField(null=True, blank=True, db_index=True)
    start_time = models.TimeField(null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(default=60)
    maximum_marks = models.DecimalField(max_digits=7, decimal_places=2, default=100)
    total_questions = models.PositiveIntegerField(default=50)
    marks_per_correct = models.DecimalField(max_digits=5, decimal_places=2, default=2.0)
    negative_marks = models.DecimalField(max_digits=5, decimal_places=2, default=0.66)
    pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=40)
    instructions = models.TextField(blank=True)
    description = models.TextField(blank=True)
    test_mode = models.CharField(max_length=20, choices=MODE_CHOICES, default="online_mcq")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft", db_index=True)

    class Meta:
        db_table = "tests"
        ordering = ["-test_date", "-created_at"]
        indexes = [
            models.Index(fields=["user", "examination", "status"]),
            models.Index(fields=["user", "test_type"]),
        ]

    def __str__(self):
        return self.name


class QuestionBank(TimeStampedUUIDModel):
    DIFFICULTY_CHOICES = [
        ("easy", "Easy"),
        ("medium", "Medium"),
        ("hard", "Hard"),
    ]
    OPTION_CHOICES = [("A", "A"), ("B", "B"), ("C", "C"), ("D", "D")]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="questions")
    test = models.ForeignKey(Test, on_delete=models.SET_NULL, null=True, blank=True, related_name="questions")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="questions")
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True, related_name="questions")
    sub_topic = models.ForeignKey(SubTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="questions")

    question_text = models.TextField()
    question_image = models.ImageField(upload_to="questions/", null=True, blank=True)
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default="medium")
    option_a = models.TextField()
    option_b = models.TextField()
    option_c = models.TextField()
    option_d = models.TextField()
    correct_answer = models.CharField(max_length=1, choices=OPTION_CHOICES)
    explanation = models.TextField(blank=True)
    marks = models.DecimalField(max_digits=5, decimal_places=2, default=2.0)
    negative_marks = models.DecimalField(max_digits=5, decimal_places=2, default=0.66)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "question_bank"
        ordering = ["display_order", "created_at"]
        indexes = [
            models.Index(fields=["user", "test"]),
            models.Index(fields=["user", "examination", "subject"]),
        ]

    def __str__(self):
        return self.question_text[:60]


class TestAttempt(TimeStampedUUIDModel):
    STATUS_CHOICES = [
        ("in_progress", "In Progress"),
        ("submitted", "Submitted"),
        ("auto_submitted", "Auto Submitted"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="test_attempts")
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="attempts")
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    submitted_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="in_progress", db_index=True)
    time_taken_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "test_attempts"
        ordering = ["-started_at"]

    def __str__(self):
        return f"Attempt({self.test.name}, {self.status})"


class TestAnswer(TimeStampedUUIDModel):
    OPTION_CHOICES = [("A", "A"), ("B", "B"), ("C", "C"), ("D", "D")]

    attempt = models.ForeignKey(TestAttempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(QuestionBank, on_delete=models.CASCADE, related_name="answers")
    selected_option = models.CharField(max_length=1, choices=OPTION_CHOICES, null=True, blank=True)
    is_marked_for_review = models.BooleanField(default=False)
    is_correct = models.BooleanField(null=True, blank=True)
    marks_awarded = models.DecimalField(max_digits=6, decimal_places=2, default=0)

    class Meta:
        db_table = "test_answers"
        constraints = [
            models.UniqueConstraint(fields=["attempt", "question"], name="unique_answer_per_attempt_question"),
        ]


class TestResult(TimeStampedUUIDModel):
    SOURCE_CHOICES = [
        ("online_mcq", "Online MCQ"),
        ("manual_offline", "Manual / Offline"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="test_results")
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="results")
    attempt = models.OneToOneField(TestAttempt, on_delete=models.SET_NULL, null=True, blank=True, related_name="result")
    source_mode = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="online_mcq")

    total_questions = models.PositiveIntegerField(default=0)
    attempted_count = models.PositiveIntegerField(default=0)
    correct_count = models.PositiveIntegerField(default=0)
    incorrect_count = models.PositiveIntegerField(default=0)
    unattempted_count = models.PositiveIntegerField(default=0)

    maximum_marks = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    marks_obtained = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    score_percentage = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    accuracy_percentage = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    time_taken_minutes = models.PositiveIntegerField(default=0)

    difficulty = models.CharField(max_length=20, blank=True)
    performance_notes = models.TextField(blank=True)
    weak_topics = models.TextField(blank=True)
    improvement_areas = models.TextField(blank=True)
    modification_history = models.JSONField(default=list)
    passed = models.BooleanField(default=False)

    class Meta:
        db_table = "test_results"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "test"]),
            models.Index(fields=["user", "source_mode"]),
        ]

    def __str__(self):
        return f"Result({self.test.name}: {self.marks_obtained}/{self.maximum_marks})"
