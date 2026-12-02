@IsTest
private class LeadQualificationTest {
    private static Lead hotLead(String name, Boolean consent) {
        return new Lead(
            LastName = name, Company = 'Example Company', Email = name.replace(' ', '.') + '@example.invalid',
            Web_Visits__c = 12, Pricing_Page_Visit__c = true, Demo_Requested__c = true,
            Target_Segment__c = true, Purchase_Timeline_Days__c = 20, Follow_Up_Consent__c = consent
        );
    }

    @IsTest
    static void qualificationFollowsSignalsAndTasksRequireConsent() {
        Lead hot = hotLead('Consenting', true);
        Lead noConsent = hotLead('No consent', false);
        Lead suppressed = hotLead('Opted out', true);
        suppressed.HasOptedOutOfEmail = true;
        Lead warm = new Lead(LastName = 'Warm', Company = 'Warm Example', Demo_Requested__c = true, Web_Visits__c = 2);
        Lead cold = new Lead(LastName = 'Cold', Company = 'Cold Example', Web_Visits__c = 1);
        insert new List<Lead>{ hot, noConsent, suppressed, warm, cold };

        Set<Id> leadIds = new Set<Id>{ hot.Id, noConsent.Id, suppressed.Id, warm.Id, cold.Id };
        Map<Id, Lead> saved = new Map<Id, Lead>([
            SELECT Qualification_Score__c, Qualification_Priority__c FROM Lead WHERE Id IN :leadIds
        ]);
        System.assertEquals(100, saved.get(hot.Id).Qualification_Score__c);
        System.assertEquals('Hot', saved.get(hot.Id).Qualification_Priority__c);
        System.assertEquals('Hot', saved.get(noConsent.Id).Qualification_Priority__c);
        System.assertEquals(41, saved.get(warm.Id).Qualification_Score__c);
        System.assertEquals('Warm', saved.get(warm.Id).Qualification_Priority__c);
        System.assertEquals(3, saved.get(cold.Id).Qualification_Score__c);
        System.assertEquals('Cold', saved.get(cold.Id).Qualification_Priority__c);

        hot.Title = 'Operations Manager';
        update hot;
        List<Task> tasks = [
            SELECT WhoId, OwnerId, ActivityDate, Priority FROM Task
            WHERE WhoId IN :leadIds AND Subject = 'Follow up on qualified lead (qualification)'
        ];
        System.assertEquals(1, tasks.size());
        System.assertEquals(hot.Id, tasks[0].WhoId);
        System.assertEquals(UserInfo.getUserId(), tasks[0].OwnerId);
        System.assertEquals(Date.today().addDays(1), tasks[0].ActivityDate);
        System.assertEquals('High', tasks[0].Priority);
    }

    @IsTest
    static void preservesWebsiteScoreAndSchedulesWarmFollowUp() {
        Lead siteLead = hotLead('Website warm lead', true);
        siteLead.Intake_Reference__c = 'a39cf468-2128-4aed-98bf-38f3ac18c694';
        siteLead.Intake_AI_Score__c = 49;
        siteLead.Intake_AI_Topic__c = 'CRM integration';
        insert siteLead;
        Lead savedLead = [SELECT Qualification_Score__c, Qualification_Priority__c FROM Lead WHERE Id = :siteLead.Id];
        System.assertEquals(49, savedLead.Qualification_Score__c);
        System.assertEquals('Warm', savedLead.Qualification_Priority__c);
        Task followUp = [SELECT Priority, ActivityDate FROM Task WHERE WhoId = :siteLead.Id];
        System.assertEquals('Normal', followUp.Priority);
        System.assertEquals(Date.today().addDays(3), followUp.ActivityDate);
    }

    @IsTest
    static void actionReturnsOneResultPerRequest() {
        Lead leadRecord = hotLead('Agent action', true);
        insert leadRecord;
        GetLeadQualificationSignals.Request valid = new GetLeadQualificationSignals.Request();
        valid.leadId = String.valueOf(leadRecord.Id);
        GetLeadQualificationSignals.Request invalid = new GetLeadQualificationSignals.Request();
        invalid.leadId = String.valueOf(UserInfo.getUserId());

        List<GetLeadQualificationSignals.Result> results = GetLeadQualificationSignals.getSignals(
            new List<GetLeadQualificationSignals.Request>{ valid, invalid, valid }
        );
        System.assertEquals(3, results.size());
        System.assertEquals(true, results[0].leadFound);
        System.assertEquals(100, results[0].qualificationScore);
        System.assertEquals(false, results[1].leadFound);
        System.assertEquals(true, results[2].eligibleForFollowUp);
    }
}
